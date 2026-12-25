# Guía para revisar las señas

Esta guía es para quien revisa. No hace falta saber de programación. La página está en inglés; las correcciones se pueden escribir en español o en inglés.

**Qué se pide:** mirar cómo seña el avatar cada letra y palabra, y decir si está bien o qué hay que cambiar. No se usa la cámara y nada sale de esta computadora.

## Entrar

1. Abre **http://localhost:5173/review** en Chrome.
2. Escribe la **clave** que te dieron.
3. Elige un **seudónimo**, no tu nombre ni tu correo. Usa siempre el mismo: solo puedes cambiar lo que escribiste con él.
4. Contesta si **dominas ASL**. Una seña queda validada solo si la aprueba alguien que lo domina.

Si sale "Page not found", el modo está apagado. Mira "Encenderlo", al final.

## Revisar una seña

1. Elige una de la lista. Primero están las que la medición automática encontró mal ("Low accuracy").
2. Mírala **antes de abrir el video**. A la derecha está la mano de cerca. Puedes pausar, ir cuadro por cuadro, bajar la velocidad y ver la mano desde otro lado (*Side*, *Palm*, *Back*, *Top*).
3. Si quieres comparar, pulsa **Reference video**.
4. Responde:

| Botón | Cuándo |
|---|---|
| **Correct** | La seña está bien |
| **Needs correction** | Algo hay que cambiar. Escribe qué |
| **Not sure** | No la conoces, o tienes dudas. Puedes explicar por qué |

5. Repite con el otro avatar: **Now check it with Man**. Una seña queda aprobada cuando lo está con los dos.

## Escribir una corrección

- Describe **lo que se ve mal y cómo debería verse**: "El pulgar queda separado; debe tocar el dedo medio".
- Una corrección por problema.
- Si el error está en un momento, **pausa ahí** antes de pulsar *Needs correction*: el cuadro se adjunta solo. Para marcar un tramo, avanza y pulsa *Extend to this frame*.
- Se guarda sola. Espera a que diga **Saved**. Si dice **Not saved**, tu texto sigue en este navegador: pulsa *Try again*.

## Volver a mirar

Cuando algo espera por ti sale un aviso amarillo arriba. **Show them** te lleva.

- **Question for you:** hay una duda sobre tu corrección. Contéstala.
- **Ready for you to look again:** se hizo un cambio. Mira la seña y elige *Yes, it is fixed* o *No, still wrong*. Si está arreglada, todavía falta decir si la seña entera es **Correct**.
- **Changed since approval:** la seña cambió después de que la aprobaste, así que hay que mirarla otra vez.

Si la página dice que lo que ves no es la versión actual, pulsa **Reload**.

## Atajos

**C** correcta · **N** necesita corrección · **U** dudas · **J** siguiente · **K** anterior · **W** cambia de avatar. No actúan mientras escribes, y se pueden apagar al final de la página.

## Guardar una copia

**Export**, al final de la página, descarga todas las revisiones. Hazlo al terminar cada día. **Import** las recupera y no borra lo que ya haya. Ese archivo lleva tus textos: no lo publiques.

---

## Encenderlo (para quien administra la computadora)

En dos terminales, desde la carpeta del proyecto. La clave la eliges tú:

```bash
SIGNSEAL_REVIEW_KEY='una clave larga' apps/api/.venv/bin/uvicorn asgi:app --app-dir apps/api --port 8787
pnpm dev
```

Sin esa clave el modo no existe. Tampoco se abre desde otra computadora, aunque se sepa la clave.

Después de una sesión:

```bash
pnpm review:pending       # lo que hay que corregir, lo que espera a la persona y lo que caducó
pnpm review approvals     # lleva las aprobaciones a la app: escribe docs/audit/aprobaciones.json y los estados
```

En `https://localhost` hay que actualizar antes el sitio (P-37). Las fichas de los dos sitios no se mezclan: conviene usar siempre el mismo (P-40).
