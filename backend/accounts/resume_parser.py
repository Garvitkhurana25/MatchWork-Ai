"""
Resume parsing for freelancer profiles.

Reads a PDF or DOCX resume, pulls out the plain text, then finds:
  - skills   (matched against a skill catalogue plus any SkillTaxonomy rows in the database)
  - experience in years (from phrases like "3+ years of experience")

Runs synchronously when the resume is uploaded, so it works without Celery or Redis.
"""
import io
import logging
import re
import zipfile
from xml.etree import ElementTree

logger = logging.getLogger(__name__)

PDF_MAGIC = b'%PDF-'
ZIP_MAGIC = b'PK\x03\x04'

# Canonical skill name -> other ways people write it in resumes and job posts
SKILL_CATALOGUE = {
    'Python': ['python', 'python3'],
    'JavaScript': ['javascript', 'js', 'es6'],
    'TypeScript': ['typescript'],
    'React': ['react', 'reactjs', 'react.js'],
    'React Native': ['react native'],
    'Next.js': ['next.js', 'nextjs'],
    'Vue': ['vue', 'vuejs', 'vue.js'],
    'Angular': ['angular', 'angularjs'],
    'Svelte': ['svelte'],
    'Redux': ['redux', 'redux toolkit'],
    'HTML': ['html', 'html5'],
    'CSS': ['css', 'css3'],
    'Tailwind CSS': ['tailwind', 'tailwindcss', 'tailwind css'],
    'Bootstrap': ['bootstrap'],
    'Sass': ['sass', 'scss'],
    'Node.js': ['nodejs', 'node.js'],
    'Express': ['expressjs', 'express.js'],
    'Django': ['django'],
    'Django REST Framework': ['django rest framework', 'drf', 'django rest'],
    'Flask': ['flask'],
    'FastAPI': ['fastapi'],
    'Java': ['java'],
    'Spring Boot': ['spring boot', 'springboot'],
    'Kotlin': ['kotlin'],
    'Swift': ['swift'],
    'Flutter': ['flutter'],
    'Dart': ['dart'],
    'Android': ['android'],
    'iOS': ['ios'],
    'C': ['c language', 'c programming'],
    'C++': ['c++', 'cpp'],
    'C#': ['c#', 'csharp'],
    '.NET': ['.net', 'dotnet', 'asp.net'],
    'Go': ['golang'],
    'Rust': ['rust'],
    'PHP': ['php'],
    'Laravel': ['laravel'],
    'Ruby on Rails': ['ruby on rails', 'rails'],
    'WordPress': ['wordpress'],
    'Shopify': ['shopify'],
    'SQL': ['sql'],
    'PostgreSQL': ['postgresql', 'postgres'],
    'MySQL': ['mysql'],
    'SQLite': ['sqlite'],
    'MongoDB': ['mongodb', 'mongo'],
    'Redis': ['redis'],
    'Firebase': ['firebase'],
    'Supabase': ['supabase'],
    'GraphQL': ['graphql'],
    'REST API': ['rest api', 'rest apis', 'restful', 'restful api'],
    'Docker': ['docker'],
    'Kubernetes': ['kubernetes', 'k8s'],
    'AWS': ['aws', 'amazon web services'],
    'Azure': ['azure'],
    'Google Cloud': ['gcp', 'google cloud'],
    'Git': ['git', 'github', 'gitlab'],
    'CI/CD': ['ci/cd', 'github actions', 'jenkins'],
    'Linux': ['linux', 'ubuntu'],
    'Machine Learning': ['machine learning', 'ml'],
    'Deep Learning': ['deep learning'],
    'NLP': ['nlp', 'natural language processing'],
    'Computer Vision': ['computer vision', 'opencv'],
    'TensorFlow': ['tensorflow'],
    'PyTorch': ['pytorch'],
    'scikit-learn': ['scikit-learn', 'sklearn'],
    'Pandas': ['pandas'],
    'NumPy': ['numpy'],
    'Data Analysis': ['data analysis', 'data analytics'],
    'Power BI': ['power bi', 'powerbi'],
    'Tableau': ['tableau'],
    'Excel': ['excel', 'ms excel'],
    'Figma': ['figma'],
    'Adobe XD': ['adobe xd'],
    'Photoshop': ['photoshop'],
    'Illustrator': ['illustrator'],
    'UI/UX Design': ['ui/ux', 'ux design', 'ui design', 'user experience'],
    'Graphic Design': ['graphic design', 'logo design', 'branding'],
    'Video Editing': ['video editing', 'premiere pro', 'after effects'],
    'SEO': ['seo', 'search engine optimization'],
    'Content Writing': ['content writing', 'copywriting', 'blog writing'],
    'Digital Marketing': ['digital marketing', 'social media marketing'],
    'Testing': ['unit testing', 'pytest', 'jest', 'selenium'],
}

_EXPERIENCE_PATTERNS = [
    re.compile(r'(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:years?|yrs?)\s*(?:of\s+)?(?:professional\s+|work\s+|industry\s+)?experience', re.I),
    re.compile(r'experience\s*(?:of|:|-)?\s*(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:years?|yrs?)', re.I),
]


class ResumeParseError(Exception):
    """Raised when the resume text cannot be read."""


def _alias_pattern(alias):
    # Word-boundary match that also works for names like c++, c#, .net and node.js
    return re.compile(r'(?<![a-z0-9+#.])' + re.escape(alias.lower()) + r'(?![a-z0-9+#])')


_catalogue_cache = {'key': None, 'patterns': None}


def _taxonomy_rows():
    try:
        from projects.models import SkillTaxonomy

        return list(SkillTaxonomy.objects.values_list('skill_name', 'synonyms', 'id'))
    except Exception:  # database not ready (e.g. during migrations)
        logger.debug('SkillTaxonomy not available, using built-in catalogue only')
        return []


def _build_catalogue():
    """
    Compile the skill patterns once and reuse them.
    The cache is rebuilt only when the SkillTaxonomy table changes.
    """
    rows = _taxonomy_rows()
    cache_key = tuple((name, tuple(synonyms or []), pk) for name, synonyms, pk in rows)
    if _catalogue_cache['key'] == cache_key and _catalogue_cache['patterns'] is not None:
        return _catalogue_cache['patterns']

    catalogue = {name: list(aliases) + [name.lower()] for name, aliases in SKILL_CATALOGUE.items()}
    for skill_name, synonyms, _pk in rows:
        aliases = catalogue.setdefault(skill_name, [skill_name.lower()])
        for synonym in synonyms or []:
            if isinstance(synonym, str) and synonym.strip():
                aliases.append(synonym.strip().lower())

    patterns = {name: [_alias_pattern(alias) for alias in set(aliases)] for name, aliases in catalogue.items()}
    _catalogue_cache['key'] = cache_key
    _catalogue_cache['patterns'] = patterns
    return patterns


def extract_skills_many(texts):
    """Extract skills for several texts while reading the catalogue only once."""
    patterns = _build_catalogue()
    results = []
    for text in texts:
        lowered = (text or '').lower()
        found = [name for name, pats in patterns.items() if any(p.search(lowered) for p in pats)]
        results.append(sorted(found, key=str.lower))
    return results


def extract_skills(text):
    """Return a sorted list of canonical skill names found in the text."""
    if not text:
        return []
    return extract_skills_many([text])[0]


def extract_experience_years(text):
    """Return the largest 'X years of experience' value mentioned, or None."""
    values = []
    for pattern in _EXPERIENCE_PATTERNS:
        for match in pattern.finditer(text or ''):
            value = float(match.group(1))
            if 0 < value <= 40:
                values.append(value)
    return max(values) if values else None


def experience_level(years):
    if years is None:
        return 'Not stated'
    if years < 1:
        return 'Entry level'
    if years < 3:
        return 'Junior'
    if years < 6:
        return 'Mid level'
    return 'Senior'


def _pdf_with_pypdf(data):
    from pypdf import PdfReader  # pip install pypdf

    return '\n'.join((page.extract_text() or '') for page in PdfReader(io.BytesIO(data)).pages)


def _pdf_with_pypdf2(data):
    from PyPDF2 import PdfReader  # older name of pypdf

    return '\n'.join((page.extract_text() or '') for page in PdfReader(io.BytesIO(data)).pages)


def _pdf_with_pdfplumber(data):
    import pdfplumber  # pip install pdfplumber

    with pdfplumber.open(io.BytesIO(data)) as pdf:
        return '\n'.join((page.extract_text() or '') for page in pdf.pages)


def _pdf_with_pdfminer(data):
    from pdfminer.high_level import extract_text  # pip install pdfminer.six

    return extract_text(io.BytesIO(data))


# Tried in order. The first library that is installed AND returns text wins.
_PDF_READERS = [
    ('pypdf', _pdf_with_pypdf),
    ('PyPDF2', _pdf_with_pypdf2),
    ('pdfplumber', _pdf_with_pdfplumber),
    ('pdfminer.six', _pdf_with_pdfminer),
]


def _text_from_pdf(data):
    import sys

    installed, failures = [], []
    for name, reader in _PDF_READERS:
        try:
            text = reader(data)
        except ImportError as exc:
            # Keep the real reason: a package can be installed but fail to import (broken install, wrong version)
            failures.append(f'{name}: {exc}')
            continue
        except Exception as exc:
            installed.append(name)
            logger.warning('PDF reader %s could not read this file: %s', name, exc)
            continue
        installed.append(name)
        if text and text.strip():
            return text

    if installed:
        # A library loaded but found no text: usually a scanned (image-only) PDF
        raise ResumeParseError(
            'This PDF has no readable text (it may be a scanned image). '
            'Export it from Word or Google Docs as a PDF, or upload the DOCX file.'
        )

    logger.error('No PDF library could be imported by %s. Details: %s', sys.executable, '; '.join(failures))
    raise ResumeParseError(
        f'No PDF library is available to the Python running Django ({sys.executable}). '
        f'Stop the server and run: "{sys.executable}" -m pip install pypdf'
    )


def _text_from_docx(data):
    namespace = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            xml = archive.read('word/document.xml')
    except (zipfile.BadZipFile, KeyError) as exc:
        raise ResumeParseError('This DOCX file could not be read. Please save it again from Word.') from exc
    root = ElementTree.fromstring(xml)
    paragraphs = []
    for paragraph in root.iter(f'{namespace}p'):
        texts = [node.text for node in paragraph.iter(f'{namespace}t') if node.text]
        if texts:
            paragraphs.append(''.join(texts))
    return '\n'.join(paragraphs)


def read_resume_text(file_field):
    """Read text from a saved PDF or DOCX FileField."""
    file_field.open('rb')
    try:
        data = file_field.read()
    finally:
        file_field.close()
    if data.startswith(PDF_MAGIC):
        return _text_from_pdf(data)
    if data.startswith(ZIP_MAGIC):
        return _text_from_docx(data)
    raise ResumeParseError('Only PDF and DOCX resumes can be analysed.')


def clean_text(text):
    """
    PostgreSQL refuses text that contains NUL characters, which some PDFs produce.
    Remove them and other control characters, and squeeze repeated spaces.
    """
    text = (text or '').replace('\x00', ' ')
    text = re.sub(r'[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]', ' ', text)
    text = re.sub(r'[ \t]+', ' ', text)
    text = re.sub(r'\n\s*\n+', '\n', text)
    return text.strip()


def analyse_resume(profile):
    """
    Parse profile.resume_file and store the results on the profile.
    Returns an error message string, or '' when parsing succeeded.
    """
    from django.utils import timezone

    if not profile.resume_file:
        profile.resume_text = ''
        profile.extracted_skills = {}
        profile.resume_parsed_at = None
        return ''

    try:
        text = read_resume_text(profile.resume_file)
    except ResumeParseError as exc:
        profile.resume_text = ''
        profile.extracted_skills = {}
        profile.resume_parsed_at = None
        return str(exc)

    text = clean_text(text)
    years = extract_experience_years(text)
    profile.resume_text = text[:50000]
    profile.extracted_skills = {
        'skills': extract_skills(text),
        'experience_years': years,
        'experience_level': experience_level(years),
    }
    profile.resume_parsed_at = timezone.now()
    if not text:
        return 'No text was found in this resume. If it is a scanned image, upload a text-based PDF or DOCX.'
    return ''
