import os
import ipaddress
import httpx
from dotenv import load_dotenv

load_dotenv()

ABUSEIPDB_API_KEY = os.getenv("ABUSEIPDB_API_KEY")
ABUSEIPDB_URL = "https://api.abuseipdb.com/api/v2/check"


def is_public_ip(ip_str: str) -> bool:
    try:
        ip_obj = ipaddress.ip_address(ip_str)
        return ip_obj.is_global
    except ValueError:
        return False


def check_ip_reputation(ip: str) -> dict:
    if not is_public_ip(ip):
        return {"ip": ip, "status": "IP privado/reservado (ignorado na consulta externa)"}

    if not ABUSEIPDB_API_KEY:
        return {"ip": ip, "status": "Chave ABUSEIPDB_API_KEY não configurada"}

    headers = {
        "Key": ABUSEIPDB_API_KEY,
        "Accept": "application/json",
    }
    params = {
        "ipAddress": ip,
        "maxAgeInDays": "90",
    }

    try:
        with httpx.Client(timeout=5.0) as client:
            resp = client.get(ABUSEIPDB_URL, headers=headers, params=params)
            if resp.status_code != 200:
                return {"ip": ip, "status": f"Falha na consulta (HTTP {resp.status_code})"}

            data = resp.json().get("data", {})
            return {
                "ip": ip,
                "abuse_confidence_score": data.get("abuseConfidenceScore", 0),
                "country": data.get("countryCode"),
                "isp": data.get("isp"),
                "domain": data.get("domain"),
                "total_reports": data.get("totalReports", 0),
                "is_tor": data.get("isTor", False),
            }
    except Exception as e:
        return {"ip": ip, "status": f"Timeout/Erro de rede: {str(e)}"}


def enrich_iocs(iocs: dict) -> dict:
    """Enriquece todos os IPs públicos extraídos com dados reais do AbuseIPDB."""
    ips = iocs.get("ips", [])
    ip_reports = [check_ip_reputation(ip) for ip in ips[:5]]  # Limita a 5 IPs por incidente
    return {
        "ip_reputation": ip_reports,
        "hashes_detected": iocs.get("hashes", []),
    }