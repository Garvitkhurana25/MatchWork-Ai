"""
AI job matching for freelancers.

The same score is used in both directions:
  - freelancer side: rank open jobs for one freelancer
  - client side: rank freelancers for one posted job

Score (0-100) when the job lists skills:
  65% skill coverage  - share of the job's required skills found on the resume
  20% text similarity - cosine similarity between resume text and job description
  15% experience      - years of experience from the resume, full marks at 5+ years
When the job lists no detectable skills: 80% text similarity + 20% experience.
"""
import math
import re
from collections import Counter

from accounts.resume_parser import extract_skills

_STOPWORDS = {
    'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'can', 'for', 'from', 'has', 'have', 'i', 'in',
    'is', 'it', 'its', 'me', 'my', 'need', 'needs', 'of', 'on', 'or', 'our', 'should', 'that', 'the',
    'their', 'this', 'to', 'us', 'we', 'will', 'with', 'you', 'your', 'looking', 'project', 'work',
    'experience', 'years', 'year', 'good', 'strong', 'skills', 'knowledge',
}


def tokenize(text):
    words = re.findall(r'[a-z][a-z0-9+#.]*', (text or '').lower())
    return Counter(word.strip('.') for word in words if word not in _STOPWORDS and len(word) > 1)


def cosine_similarity(a, b):
    if not a or not b:
        return 0.0
    shared = set(a) & set(b)
    dot = sum(a[word] * b[word] for word in shared)
    norm = math.sqrt(sum(v * v for v in a.values())) * math.sqrt(sum(v * v for v in b.values()))
    return dot / norm if norm else 0.0


def requirement_list(value):
    """extracted_requirements may be a list, {"skills": [...]}, or a {skill: weight} map."""
    if not value:
        return []
    if isinstance(value, list):
        return [item if isinstance(item, str) else item.get('name', '') for item in value if item]
    if isinstance(value, dict):
        for key in ('skills', 'required_skills'):
            if isinstance(value.get(key), list):
                return requirement_list(value[key])
        return list(value.keys())
    return []


def project_skills(project):
    """Skills the client listed plus skills detected in the title and description."""
    listed = requirement_list(project.extracted_requirements)
    detected = extract_skills(f'{project.title}\n{project.description_raw}')
    merged = {}
    for skill in listed + detected:
        if skill and skill.lower() not in merged:
            merged[skill.lower()] = skill
    return list(merged.values())


def freelancer_skills(profile):
    data = profile.extracted_skills or {}
    if isinstance(data, dict):
        return data.get('skills', []) or []
    if isinstance(data, list):
        return data
    return []


def experience_factor(profile):
    """Uses the larger of: years written on the resume, years from the profile's experience entries."""
    from accounts.models import work_experience_years

    data = profile.extracted_skills if isinstance(profile.extracted_skills, dict) else {}
    years = max(float(data.get('experience_years') or 0), work_experience_years(profile) if profile.pk else 0) or None
    if not years:
        return 0.0, None
    return min(float(years) / 5.0, 1.0), years


def combine(coverage, text_score, exp_score, has_required):
    if has_required:
        value = 0.65 * coverage + 0.20 * text_score + 0.15 * exp_score
    else:
        value = 0.80 * text_score + 0.20 * exp_score
    return round(min(value, 1.0) * 100)


class FreelancerMatcher:
    """Scores many projects for one freelancer, reusing the freelancer's tokens."""

    def __init__(self, profile):
        self.profile = profile
        self.skills = freelancer_skills(profile)
        self.skill_keys = {skill.lower() for skill in self.skills}
        source_text = ' '.join([profile.resume_text or '', profile.headline or '', profile.about or ''])
        self.tokens = tokenize(source_text)
        self.has_data = bool(self.skill_keys or profile.resume_text)
        self.exp_score, self.experience_years = experience_factor(profile)

    def score(self, project, required=None):
        required = project_skills(project) if required is None else required
        matched = [skill for skill in required if skill.lower() in self.skill_keys]
        missing = [skill for skill in required if skill.lower() not in self.skill_keys]

        if not self.has_data:
            return {'match_score': None, 'matched_skills': [], 'missing_skills': required, 'project_skills': required}

        text_score = cosine_similarity(self.tokens, tokenize(f'{project.title} {project.description_raw}'))
        coverage = len(matched) / len(required) if required else 0.0
        return {
            'match_score': combine(coverage, text_score, self.exp_score, bool(required)),
            'matched_skills': matched,
            'missing_skills': missing,
            'project_skills': required,
        }


class ProjectMatcher:
    """Scores many freelancers for one project (used on the client side)."""

    def __init__(self, project):
        self.project = project
        self.required = project_skills(project)
        self.required_keys = {skill.lower(): skill for skill in self.required}
        self.tokens = tokenize(f'{project.title} {project.description_raw}')

    def score(self, profile):
        skills = freelancer_skills(profile)
        skill_keys = {skill.lower() for skill in skills}
        matched = [skill for key, skill in self.required_keys.items() if key in skill_keys]
        missing = [skill for key, skill in self.required_keys.items() if key not in skill_keys]
        resume_tokens = tokenize(' '.join([profile.resume_text or '', profile.headline or '', profile.about or '']))
        text_score = cosine_similarity(resume_tokens, self.tokens)
        exp_score, years = experience_factor(profile)
        coverage = len(matched) / len(self.required) if self.required else 0.0
        return {
            'match_score': combine(coverage, text_score, exp_score, bool(self.required)),
            'matched_skills': matched,
            'missing_skills': missing,
            'skill_coverage': round(coverage * 100),
            'text_similarity': round(text_score * 100),
            'experience_years': years,
        }
