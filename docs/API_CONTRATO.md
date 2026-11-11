# Especificación del Contrato de API REST — AgendaPro SaaS

**Proyecto:** AgendaPro SaaS — Sistema de Gestión de Agendas, Citas y Pagos  
**Versión:** 1.0 (Sincronizada al 100% con MODELO_DATOS.md)  

---

## 1. Convenciones Generales
- **Base URL:** `http://localhost:3000`
- **Autenticación Simulada:** Cabeceras HTTP `X-User-Id` y `X-User-Role`.
- **Formato Estándar de Error (RNF-02):**
  ```json
  {
    "error": {
      "code": "SLOT_CONFLICT",
      "message": "Ese horario se cruza con una cita confirmada. Elige otro bloque."
    }
  }
