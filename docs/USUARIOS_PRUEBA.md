# Usuarios de Prueba — AgendaPro SaaS (TS14)

**Contraseña universal para todos los usuarios de prueba:** `secret`  
**Hash Bcrypt almacenado en `database/seed.sql`:** `$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW`

| ID | Nombre | Email | Rol | `no_show_count` | Notas de prueba |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `usr-1` | Daniel Administrador | `daniel@agendapro.demo` | `ADMIN` | 0 | Acceso total y visualización de `audit_logs` |
| `usr-2` | Dra. Ana Torres | `ana.torres@agendapro.demo` | `PROFESIONAL` | 0 | Perfil `prof-1` (Medicina General y Estética) |
| `usr-3` | Dr. Luis Herrera | `luis.herrera@agendapro.demo` | `PROFESIONAL` | 0 | Perfil `prof-2` (Dermatología Clínica) |
| `usr-4` | María Torres | `maria.torres@gmail.com` | `CLIENTE` | 0 | Cliente estándar (seña normal) |
| `usr-5` | Carlos Peña | `carlos.pena@gmail.com` | `CLIENTE` | 1 | Cliente con 1 inasistencia |
| `usr-6` | Lucía Ramos | `lucia.ramos@gmail.com` | `CLIENTE` | 0 | Cliente con pre-reserva `apt-3` |
| `usr-7` | Ana Díaz | `ana.diaz@gmail.com` | `CLIENTE` | 0 | Cliente en lista de espera `wtl-1` |
| `usr-8` | José López | `jose.lopez@gmail.com` | `CLIENTE` | 3 | **Alto riesgo** (`>= 2` no-shows -> exige 100% de seña) |
| `usr-9` | Pedro Salas | `pedro.salas@gmail.com` | `CLIENTE` | 0 | Cliente estándar |**
