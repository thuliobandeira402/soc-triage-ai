import os
import ipaddress
import httpx
from dotenv import load_dotenv

load_dotenv()

ABUSEIPDB_API_KEY = os.getenv("ABUSEIPDB_API_KEY")
ABUSEIPDB_URL = "https://api.abuseipdb.com/api/v2/check"

OTX_API_KEY = os.getenv("OTX_API_KEY")
OTX_FILE_URL = "https://otx.alienvault.com/api/v1/indicators/file"


def is_public_ip(ip_str: str) -> bool:
    try:
        return ipaddress.ip_address(ip_str).is_global
    except ValueError:
        return False


def check_ip_reputation(ip: str, client: httpx.Client) -> dict:
    if not is_public_ip(ip):
        return {"ip": ip, "status": "IP privado/reservado (ignorado na consulta externa)"}

    if not ABUSEIPDB_API_KEY:
        return {"ip": ip, "status": "Chave ABUSEIPDB_API_KEY não configurada"}

    headers = {"Key": ABUSEIPDB_API_KEY, "Accept": "application/json"}
    params = {"ipAddress": ip, "maxAgeInDays": "90"}

    try:
        resp = client.get(ABUSEIPDB_URL, headers=headers, params=params)
        if resp.status_code != 200:
            return {"ip": ip, "status": f"Falha na consulta AbuseIPDB (HTTP {resp.status_code})"}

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


def check_hash_reputation(file_hash: str, client: httpx.Client) -> dict:
    headers = {"Accept": "application/json"}
    if OTX_API_KEY:
        headers["X-OTX-API-KEY"] = OTX_API_KEY

    try:
        resp = client.get(f"{OTX_FILE_URL}/{file_hash}/general", headers=headers)
        if resp.status_code == 404:
            return {"hash": file_hash, "pulse_count": 0, "status": "Hash não encontrado no AlienVault OTX"}
        if resp.status_code != 200:
            return {"hash": file_hash, "status": f"Falha na consulta OTX (HTTP {resp.status_code})"}

        data = resp.json()
        pulse_info = data.get("pulse_info", {})
        pulses = pulse_info.get("pulses", [])
        malware_families = [p.get("name") for p in pulses[:3] if p.get("name")]

        return {
            "hash": file_hash,
            "pulse_count": pulse_info.get("count", 0),
            "malware_pulses": malware_families,
            "status": "Malicioso conhecido" if pulse_info.get("count", 0) > 0 else "Sem alertas no OTX",
        }
    except Exception as e:
        return {"hash": file_hash, "status": f"Timeout/Erro de rede OTX: {str(e)}"}


def enrich_iocs(iocs: dict) -> dict:
    """Enriquece IPs (AbuseIPDB) e Hashes (AlienVault OTX) usando uma única sessão HTTP."""
    ips = iocs.get("ips", [])
    hashes = iocs.get("hashes", [])

    with httpx.Client(timeout=5.0) as client:
        ip_reports = [check_ip_reputation(ip, client) for ip in ips[:5]]
        hash_reports = [check_hash_reputation(h, client) for h in hashes[:5]]

    return {
        "ip_reputation": ip_reports,
        "hash_reputation": hash_reports,
    }