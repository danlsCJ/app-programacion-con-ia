# clear_db.py - Deja la DB limpia para el video TS13
# Uso: py clear_db.py  (desde C:\AgendaPro)
# Deja: citas 6 (solo apt-1..apt-6), servicios 4, schedules 2, pagos 0, waitlist 0
# apt-2 en CONFIRMADA 2026-11-16 10:30 - listo para PT-5 No-Show en video
import json, pathlib

candidatos = [
    pathlib.Path("mock-api/db.json"),
    pathlib.Path("C:/AgendaPro/mock-api/db.json"),
    pathlib.Path(__file__).parent / "mock-api" / "db.json",
    pathlib.Path(__file__).parent / "db.json",
]
DB = None
for c in candidatos:
    if c.exists():
        DB = c
        break
if DB is None:
    print("No encontre mock-api/db.json. Corre esto desde C:\\AgendaPro")
    raise SystemExit(1)

data = json.loads(DB.read_text(encoding="utf-8"))
print(f"Antes: citas {len(data.get('appointments', []))}, servicios {len(data.get('services', []))}, schedules {len(data.get('schedules', []))}, pagos {len(data.get('payments', []))}, waitlist {len(data.get('waitlist', []))}")

keep_apt = {"apt-1","apt-2","apt-3","apt-4","apt-5","apt-6"}
if "appointments" in data:
    antes = len(data["appointments"])
    data["appointments"] = [a for a in data["appointments"] if a.get("id") in keep_apt]
    print(f"Citas: borradas {antes - len(data['appointments'])} de prueba, quedan {len(data['appointments'])}")
    for a in data["appointments"]:
        if a.get("id") == "apt-2":
            a["fecha"] = "2026-11-16"
            a["hora_inicio"] = "10:30"
            a["hora_fin"] = "11:00"
            a["estado"] = "CONFIRMADA"
            a.pop("motivo_cancelacion", None)
            print(f"apt-2 -> {a['fecha']} {a['hora_inicio']} {a['estado']}")

if "services" in data:
    data["services"] = [s for s in data["services"] if s.get("id") in {"srv-1","srv-2","srv-3","srv-4"}]
if "schedules" in data:
    data["schedules"] = [s for s in data["schedules"] if s.get("id") in {"sch-1","sch-2"}]
data["payments"] = []
data["waitlist"] = []
if "audit_logs" in data:
    data["audit_logs"] = [x for x in data["audit_logs"] if x.get("id") in {"aud-1","aud-2"}]

DB.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Despues: citas {len(data.get('appointments', []))}, servicios {len(data.get('services', []))}, schedules {len(data.get('schedules', []))}, pagos {len(data.get('payments', []))}, waitlist {len(data.get('waitlist', []))}")
print(f"Guardado en: {DB}")
print("Listo para video. Levanta backend SIN --routes.")
