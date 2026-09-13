"""
Celery tasks for the NLP matching engine.

These tasks run asynchronously via Celery + Redis and process:
1. Freelancer resume uploads  → extract text, build skill embedding
2. Project creation           → build project embedding
3. On-demand matching         → compute cosine similarity scores
"""
from __future__ import annotations

import io
import json
import pickle
import logging
from typing import List, Tuple

import numpy as np
import spacy
from celery import shared_task
from django.db import transaction
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

logger = logging.getLogger(__name__)

# ── Shared NLP Resources ──────────────────────────────────────────────

# Load spaCy model once at module level (reused across tasks)
_nlp = spacy.load("en_core_web_sm")

# Common tech / domain skills dictionary for extraction
_TECH_SKILLS: set[str] = {
    "python", "javascript", "typescript", "react", "reactjs", "react.js",
    "node", "nodejs", "node.js", "django", "flask", "fastapi",
    "postgresql", "postgres", "mysql", "mongodb", "redis",
    "html", "css", "sass", "tailwind", "tailwindcss",
    "aws", "gcp", "azure", "docker", "kubernetes", "k8s",
    "git", "github", "gitlab", "ci/cd", "jenkins",
    "java", "kotlin", "go", "golang", "rust", "c++", "c#",
    "machine learning", "ml", "deep learning", "nlp",
    "tensorflow", "pytorch", "scikit-learn", "pandas", "numpy",
    "figma", "sketch", "adobe xd", "ui/ux",
    "swift", "ios", "android", "flutter", "react native",
    "graphql", "rest", "restapi", "rest api", "grpc",
    "linux", "bash", "shell", "powershell",
    "agile", "scrum", "jira", "confluence",
    "sql", "nosql", "elasticsearch", "firebase",
    "php", "laravel", "ruby", "rails", "ruby on rails",
    "wordpress", "shopify", "woocommerce",
    "vue", "vuejs", "vue.js", "angular", "svelte",
    "nextjs", "next.js", "nuxt", "nuxtjs",
    "vercel", "netlify", "heroku",
    "blockchain", "web3", "solidity", "smart contracts",
    "video editing", "photoshop", "illustrator", "premiere pro",
    "copywriting", "seo", "sem", "content marketing",
    "data analysis", "tableau", "power bi", "excel",
    "project management", "product management",
}

# ── Helper: Text Preprocessing ────────────────────────────────────────


def preprocess_text(text: str) -> str:
    """Tokenize, lemmatize, and clean text with spaCy."""
    doc = _nlp(text.lower())
    tokens = [
        token.lemma_
        for token in doc
        if not token.is_stop
        and not token.is_punct
        and not token.is_space
        and len(token.text) > 1
    ]
    return " ".join(tokens)


def extract_skills(text: str) -> List[str]:
    """Extract known tech skills from free-form text."""
    text_lower = text.lower()
    found: list[str] = []

    # Direct keyword match against our skills dictionary
    for skill in _TECH_SKILLS:
        if skill in text_lower:
            found.append(skill)

    # Also extract noun chunks that might be multi-word skills
    doc = _nlp(text)
    for chunk in doc.noun_chunks:
        chunk_lower = chunk.text.lower().strip()
        if chunk_lower in _TECH_SKILLS:
            found.append(chunk_lower)

    # Deduplicate while preserving order
    seen = set()
    unique: list[str] = []
    for s in found:
        if s not in seen:
            seen.add(s)
            unique.append(s)
    return unique


# ── Global TF-IDF Vectorizer (fit on-demand, cached) ─────────────────

_vectorizer: TfidfVectorizer | None = None
_vocabulary: List[str] = []


def _get_vectorizer() -> TfidfVectorizer:
    """
    Return a fitted TfidfVectorizer.
    For a production system you'd fit once on a large corpus of
    project descriptions + freelancer bios and persist the vectorizer.
    Here we use a pre-built vocabulary of all known skills.
    """
    global _vectorizer, _vocabulary
    if _vectorizer is None:
        _vocabulary = sorted(_TECH_SKILLS)
        _vectorizer = TfidfVectorizer(vocabulary=_vocabulary)
        # Fit with identity matrix so every vocab word maps to a column
        _vectorizer.fit([" ".join(_vocabulary)])
    return _vectorizer


def vectorize_skills(skills: List[str]) -> np.ndarray:
    """Convert a list of skill strings into a TF-IDF vector."""
    vec = _get_vectorizer()
    text = " ".join(skills)
    processed = preprocess_text(text)
    return vec.transform([processed]).toarray().flatten()


# ── Celery Tasks ──────────────────────────────────────────────────────


@shared_task(bind=True, max_retries=3, default_retry_delay=10)
def process_freelancer_profile(self, freelancer_id: str) -> dict:
    """
    Triggered when a freelancer uploads a resume or updates their profile.
    - Extracts text from the resume (if present).
    - Extracts skills from bio + resume text.
    - Builds an embedding vector and saves it to the profile.
    """
    from accounts.models import FreelancerProfile

    try:
        profile = FreelancerProfile.objects.select_related("user").get(id=freelancer_id)
    except FreelancerProfile.DoesNotExist:
        logger.error("FreelancerProfile %s not found", freelancer_id)
        return {"error": "Profile not found"}

    # Combine all available text for skill extraction
    text_parts = [profile.bio, profile.headline or ""]
    if profile.resume_text:
        text_parts.append(profile.resume_text)
    combined_text = " ".join(text_parts)

    # Extract skills (merge with any skills already set manually)
    auto_skills = extract_skills(combined_text)
    existing = set(profile.skills or [])
    all_skills = list(existing.union(set(auto_skills)))

    # Build embedding vector
    embedding = vectorize_skills(all_skills)

    with transaction.atomic():
        profile.skills = all_skills
        profile.embedding_vector = pickle.dumps(embedding)
        profile.save(update_fields=["skills", "embedding_vector", "updated_at"])

    logger.info(
        "Processed profile %s: %d skills extracted, embedding shape %s",
        freelancer_id,
        len(all_skills),
        embedding.shape,
    )
    return {
        "freelancer_id": str(freelancer_id),
        "skills_count": len(all_skills),
        "skills": all_skills,
    }


@shared_task(bind=True, max_retries=3, default_retry_delay=10)
def process_project_embedding(self, project_id: str) -> dict:
    """
    Triggered when a client creates or updates a project.
    - Extracts skills from description + required_skills field.
    - Builds an embedding vector and saves it to the project.
    """
    from projects.models import Project

    try:
        project = Project.objects.get(id=project_id)
    except Project.DoesNotExist:
        logger.error("Project %s not found", project_id)
        return {"error": "Project not found"}

    combined_text = f"{project.description} {' '.join(project.required_skills or [])}"
    auto_skills = extract_skills(combined_text)
    existing = set(project.required_skills or [])
    all_skills = list(existing.union(set(auto_skills)))

    embedding = vectorize_skills(all_skills)

    with transaction.atomic():
        project.required_skills = all_skills
        project.embedding_vector = pickle.dumps(embedding)
        project.save(update_fields=["required_skills", "embedding_vector", "updated_at"])

    logger.info(
        "Processed project %s: %d skills, embedding shape %s",
        project_id,
        len(all_skills),
        embedding.shape,
    )
    return {
        "project_id": str(project_id),
        "skills_count": len(all_skills),
        "skills": all_skills,
    }


@shared_task(bind=True, max_retries=2, default_retry_delay=15)
def compute_match_scores(self, project_id: str) -> dict:
    """
    Computes compatibility scores between a project and all freelancers.
    - Loads all freelancer profiles with embedding vectors.
    - Computes cosine similarity against the project embedding.
    - Updates or creates Application rows with the match_score.
    """
    from projects.models import Project
    from accounts.models import FreelancerProfile

    try:
        project = Project.objects.get(id=project_id)
    except Project.DoesNotExist:
        logger.error("Project %s not found", project_id)
        return {"error": "Project not found"}

    if project.embedding_vector is None:
        logger.warning("Project %s has no embedding; skipping match", project_id)
        return {"error": "No project embedding"}

    project_vec = pickle.loads(project.embedding_vector).reshape(1, -1)

    # Get all freelancers who have an embedding
    profiles = FreelancerProfile.objects.filter(
        embedding_vector__isnull=False,
        available=True,
    ).select_related("user")

    if not profiles.exists():
        logger.info("No freelancers with embeddings found")
        return {"scores": []}

    from projects.models import Application

    scores = []
    with transaction.atomic():
        for profile in profiles:
            freelancer_vec = pickle.loads(profile.embedding_vector).reshape(1, -1)
            similarity = cosine_similarity(project_vec, freelancer_vec)[0][0]
            # Clamp to [0.0, 1.0]
            score = float(max(0.0, min(1.0, similarity)))

            # Update or create application record
            app, created = Application.objects.update_or_create(
                freelancer=profile.user,
                project=project,
                defaults={"match_score": score},
            )
            scores.append(
                {
                    "freelancer_id": str(profile.user_id),
                    "freelancer_name": profile.user.get_full_name(),
                    "score": round(score, 4),
                    "created": created,
                }
            )

    # Update project applications count
    project.applications_count = project.applications.count()
    project.save(update_fields=["applications_count", "updated_at"])

    # Sort by score descending
    scores.sort(key=lambda x: x["score"], reverse=True)

    logger.info(
        "Computed match scores for project %s: %d freelancers scored",
        project_id,
        len(scores),
    )
    return {"project_id": str(project_id), "scores": scores}


@shared_task(bind=True, max_retries=2, default_retry_delay=15)
def find_top_matches(self, freelancer_id: str, top_n: int = 10) -> dict:
    """
    Given a freelancer, finds the top N best-matching open projects.
    - Useful for the freelancer dashboard "Recommended Projects" feed.
    """
    from accounts.models import FreelancerProfile
    from projects.models import Project

    try:
        profile = FreelancerProfile.objects.get(id=freelancer_id)
    except FreelancerProfile.DoesNotExist:
        logger.error("FreelancerProfile %s not found", freelancer_id)
        return {"error": "Profile not found"}

    if profile.embedding_vector is None:
        return {"error": "No embedding for freelancer", "projects": []}

    freelancer_vec = pickle.loads(profile.embedding_vector).reshape(1, -1)

    open_projects = Project.objects.filter(
        status=Project.Status.OPEN,
        embedding_vector__isnull=False,
    )

    matches = []
    for project in open_projects:
        project_vec = pickle.loads(project.embedding_vector).reshape(1, -1)
        similarity = cosine_similarity(freelancer_vec, project_vec)[0][0]
        score = float(max(0.0, min(1.0, similarity)))
        if score > 0.0:
            matches.append(
                {
                    "project_id": str(project.id),
                    "title": project.title,
                    "client": project.client.get_full_name(),
                    "budget_min": str(project.budget_min),
                    "budget_max": str(project.budget_max),
                    "required_skills": project.required_skills,
                    "score": round(score, 4),
                }
            )

    matches.sort(key=lambda x: x["score"], reverse=True)
    top_matches = matches[:top_n]

    logger.info(
        "Found %d matches for freelancer %s (top score: %.4f)",
        len(top_matches),
        freelancer_id,
        top_matches[0]["score"] if top_matches else 0,
    )
    return {"freelancer_id": freelancer_id, "projects": top_matches}
