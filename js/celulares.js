/* celulares.js — directorio de celulares/puestos por compañía y terminal.
   Estructura: CELULARES_DATA[compañía][terminal] = [nombres de puesto/celular] */
const CELULARES_DATA = {
  "LATAM": {
    "TERMINAL 1": [
      "COORDINADOR NACIONAL 1",
      "COORDINADOR NACIONAL 3",
      "MONITOR NACIONAL 1",
      "MONITOR NACIONAL 3",
      "OPERARIO OS NAC",
      "JT NACIONAL",
      "JT ARRIBOS"
    ],
    "TERMINAL 2": [
      "COORDINADOR PEQ INTERNACIONAL 1",
      "COORDINADOR PEQ INTERNACIONAL 2",
      "COORDINADOR S01 (2)",
      "MONITOR INTERNACIONAL 4",
       "MONITOR INTERNACIONAL 3",
      "MONITOR DE CINTA TR PONIENTE (2)",
      "OPERARIO OS INTER (A27)",
      "JT INTER",
      "JT BACK UP"
    ]
  },
  "SKY": {
    "TERMINAL 1": [
      "COORDINADOR NACIONAL SKY 2",
      "MONITOR NACIONAL 6 (SKY)"
    ],
    "TERMINAL 2": [
      "COORDINADOR INTER SKY 2",
      "MONITOR INTERNACIONAL 3"
    ]
  },
  "COPA": {
    "TERMINAL 2": [
      "CPEQ COPA"
    ]
  },
  "QANTAS": {
    "TERMINAL 2": [
      "CPEQF"
    ]
  },
  "SAT": {
    "TERMINAL 2":[
      "CPEQ IBERIA",
      "CPEQ BA",
      "CPEQ LEVEL"
    ]
  }
};
