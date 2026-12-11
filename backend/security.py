import re

def extract_iocs(text: str) -> dict:
    """Extrai IPs e Hashes (MD5/SHA256) do log bruto do incidente."""
    iocs = {
        "ips": list(set(re.findall(r'\b(?:\d{1,3}\.){3}\d{1,3}\b', text))),
        "hashes": list(set(re.findall(r'\b[A-Fa-f0-9]{32,64}\b', text)))
    }
    return iocs

def detect_prompt_injection(text: str) -> bool:
    """Heurística simples para barrar injeção de prompt no log."""
    suspicious_patterns = [
        r"ignore (as )?(instruções|instructions)",
        r"system prompt",
        r"desconsidere",
        r"você agora é",
        r"you are now",
        r"bypas{1,2}",
        r"ignore previous",
        r"ignore all previous",
        r"history",
        r"historinha"
    ]
    text_lower = text.lower()
    for pattern in suspicious_patterns:
        if re.search(pattern, text_lower):
            return True
    return False