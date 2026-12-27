# 🧠 Juegos Mentales Diarios

Cinco retos mentales nuevos cada día, elegidos de **12 juegos distintos** de lógica, memoria, cálculo, atención, lenguaje y estrategia. Sin dependencias: solo HTML, CSS y JavaScript.

## Cómo jugar

Abre `index.html` en tu navegador, o sírvelo con cualquier servidor estático:

```bash
python3 -m http.server 8000
# luego visita http://localhost:8000
```

También funciona publicado con GitHub Pages (Settings → Pages → rama `main`, carpeta raíz).

## Los 12 juegos

| Juego | Categoría | En qué consiste |
|---|---|---|
| 🔢 Secuencia lógica | Lógica | Descubre el patrón y elige el número que sigue |
| 🧮 Cálculo mental | Cálculo | Operaciones sin calculadora |
| 🧠 Memoria numérica | Memoria | Memoriza una serie de dígitos y escríbela |
| 👀 El diferente | Atención | Encuentra el símbolo que no encaja |
| 🔤 Anagrama | Lenguaje | Ordena las letras y forma la palabra |
| 🎨 Color o palabra | Atención | Di el color de la tinta, no lo que dice (efecto Stroop) |
| 🧩 Patrón visual | Lógica | Completa la serie de figuras |
| 🎯 Estimación | Cálculo | Elige la aproximación más cercana |
| 🪜 Escalera de palabras | Lenguaje | Cambia una sola letra |
| 🗂️ Memoria en cuadrícula | Memoria | Recuerda qué casillas se iluminaron |
| ↕️ Orden numérico | Estrategia | Toca los números de menor a mayor |
| ⚡ Reacción | Atención | Toca en cuanto se ponga verde |

## Reglas

- **5 retos por día**, elegidos determinísticamente por la fecha (hora de **America/Sao_Paulo**; el día cambia a medianoche de São Paulo). Todo el mundo ve los mismos retos el mismo día.
- Ningún juego se repite dentro del día **ni respecto al día anterior**.
- **Dificultad adaptativa**: cada juego tiene nivel 1–5; sube cuando ganas y baja cuando pierdes.
- **Racha**: solo avanza cuando completas los **5/5** retos del día; si fallas un día, vuelve a empezar.
- Cada reto tiene un final claro con animación y explicación de la respuesta.
- Tu progreso, historial, racha y niveles se guardan en `localStorage` de tu navegador. Nada sale de tu dispositivo.
- Tema oscuro, diseño responsive pensado para móvil (probado en pantallas tipo Galaxy A55) y objetivos táctiles de al menos 44 px.

## Estructura

```
index.html   — estructura de la página
styles.css   — tema oscuro y animaciones
app.js       — lógica: selección diaria, los 12 juegos, estado y racha
```

## Licencia

Uso personal y educativo. Hecho con cariño para entrenar la mente un poco cada día. 🧠
