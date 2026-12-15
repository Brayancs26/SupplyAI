# NutriFlow — Planificador familiar de comidas (PWA)

Primer módulo de la app familiar: planificación semanal de desayunos, almuerzos, cenas y snacks saludables, lista de compras inteligente y despensa. HTML + JS puro, sin dependencias ni build. Funciona offline e instalable en el celular.

**Abrir:** `https://<usuario>.github.io/<repo>/nutriflow/` (mismo GitHub Pages de SupplyMind) o en local con `python3 -m http.server` dentro de esta carpeta.

## Arquitectura
| Archivo | Rol |
|---|---|
| `data.js` | Base nutricional (kcal/P/C/G por 100 g, peso por unidad, pasillo, alérgenos, precio S/ referencial) + 14 recetas (4 desayunos, 4 almuerzos, 4 cenas, 2 snacks). |
| `engine.js` | Lógica pura: macros calculados desde ingredientes, escalado de porciones, consolidación de compras, cruce con despensa, generador semanal, sustituciones saludables, importador de texto/JSON-LD, "cocinar con lo que tengo". |
| `app.js` | Interfaz SPA (5 secciones), drag & drop + tocar para colocar, persistencia en `localStorage`. |
| `sync.js`, `config.js`, `vendor/supabase.js` | Lista compartida en tiempo real (Supabase RPC + Realtime broadcast + presencia + cola offline). |
| `supabase/001_lista_compartida.sql` | Tablas, RLS y funciones del servidor. |
| `sw.js`, `manifest.webmanifest` | PWA: offline e instalable. |

## Reglas de negocio clave
- **Sobras / batch cooking:** la comida marcada 🍱 suma el doble a la lista; la sobra ♻️ del día siguiente suma kcal pero **no** ingredientes.
- **Generador:** cuotas de energía por comida (25/35/28/12 % con snacks), ajusta porción por persona entre 0.75× y 2×, penaliza repetir recetas y el costo por porción; respeta alergias, tiempo máximo y presupuesto.
- **Despensa:** se descuenta en gramos; si cubre ≥95 % el ítem pasa a "Ya tienes en casa".
- **Precios:** referenciales (supuesto) para estimar el costo de la lista; editables en `data.js`.

## IA (opcional)
Sin IA, el importador lee texto pegado y blogs que exponen schema.org/Recipe. Para YouTube/TikTok/Instagram se requiere un backend: configura en *Despensa › Perfil* la URL de un Worker que reciba `POST {modo: "nutriflow_importar" | "nutriflow_saludable", url?, texto?}` y responda `{respuesta: "<receta en texto: título, porciones, Ingredientes, Preparación>"}`. La llave de Anthropic vive en el Worker, nunca en el navegador.

## Lista compartida en tiempo real
- **Cómo se usa:** Compras › "Compartir en tiempo real" → escribe tu nombre → envía el enlace por WhatsApp. Quien lo abre pone su nombre y ve/marca la misma lista. Se ve quién marcó cada cosa y quién está "en el súper".
- **Quien planifica es el dueño:** al cambiar el plan o la despensa, la lista de todos se recalcula sola; lo ya marcado y lo agregado a mano se conserva.
- **Sin señal:** los cambios se guardan en el celular y se envían al reconectar.
- **Servidor:** Supabase. Aplica `supabase/001_lista_compartida.sql` y llena `config.js` con la URL y la llave *publishable* del proyecto. Sin configurar, funciona en modo demo (solo pestañas del mismo equipo; `?perfil=nombre` simula otro usuario).
- **Seguridad:** cada lista tiene un código aleatorio de 128 bits. Las tablas tienen RLS sin políticas; el acceso es solo vía funciones que exigen el código. Quien tenga el enlace puede ver y marcar: compártelo solo con la familia.

## Limitaciones conocidas
- La meta calórica es una sola para toda la familia (no por miembro).
- Una lista por familia y por dueño; si el dueño usa dos equipos, solo uno publica cambios del plan.
