<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/banner-dark.svg">
  <img alt="faultferry: envía errores entre procesos y recupéralos intactos" src="../assets/banner-light.svg" width="100%">
</picture>

[English](../README.md) | [Português (Brasil)](README.pt.md) | **Español** | [日本語](README.ja.md)

[![CI](https://github.com/kwy404/faultferry/actions/workflows/ci.yml/badge.svg)](https://github.com/kwy404/faultferry/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/faultferry.svg)](https://www.npmjs.com/package/faultferry)
[![gzip size](https://img.shields.io/badge/gzip-4.7%20kB-e5484d.svg)](#tamaño)
[![dependencies](https://img.shields.io/badge/dependencies-0-2f9e6e.svg)](../package.json)
[![types](https://img.shields.io/badge/types-included-3aa6b9.svg)](../index.d.ts)
[![license](https://img.shields.io/badge/license-MIT-a0673f.svg)](../LICENSE)

**Serializa errores de JavaScript a JSON plano y deserialízalos de vuelta, sin perder nada.** faultferry conserva la clase, el mensaje, el stack, la cadena de cause (con ciclos), AggregateError, SuppressedError, DOMException, las clases de error propias y los valores lanzados que no son errores, para que puedas enviar errores entre procesos y recuperarlos intactos.

`JSON.stringify(new Error('boom'))` devuelve `{}`. Los workers, los procesos hijos, HTTP y las colas de mensajes mueven datos, no errores, así que la clase, la cadena de cause y cada campo propio se pierden por el camino. faultferry convierte cualquier valor lanzado en JSON plano y lo reconstruye al otro lado: la misma clase, mensaje, stack, cadena de cause (ciclos incluidos), miembros de AggregateError, campos de SuppressedError, name y code de DOMException y propiedades propias. Nunca lanza excepciones ante entradas hostiles y no tiene dependencias.

Sitio web y playground en vivo: https://kwy404.github.io/faultferry/es/

## Instalación

```sh
npm i faultferry
```

Builds ESM y CommonJS, tipos de TypeScript escritos a mano, Node.js 18 o posterior, Bun, Deno y navegadores modernos.

## Inicio rápido

```js
import { serialize, deserialize, register } from 'faultferry';

class HttpError extends Error {
  constructor(message, status, options) {
    super(message, options);
    this.name = 'HttpError';
    this.status = status;
  }
}
register(HttpError); // en ambos lados

const error = new HttpError('checkout failed', 502, { cause: new TypeError('fetch failed') });

const wire = JSON.stringify(serialize(error));
const back = deserialize(JSON.parse(wire));

back instanceof HttpError; // true
back.status; // 502
back.cause instanceof TypeError; // true
back.stack === error.stack; // true
```

A través de un worker:

```js
// worker.js
self.onmessage = async ({ data }) => {
  try {
    postMessage({ ok: true, value: await run(data) });
  } catch (error) {
    postMessage({ ok: false, error: serialize(error) });
  }
};

// main.js
worker.onmessage = ({ data }) => {
  if (!data.ok) throw deserialize(data.error);
};
```

Del servidor al navegador, sin filtrar stack traces:

```js
app.use((error, req, res, next) => {
  res.status(error.status ?? 500).json(serialize(error, { stack: false, maxDepth: 8 }));
});
```

## API

### `serialize(value, options?)`

Convierte cualquier valor, normalmente algo que se lanzó, en un valor plano que `JSON.stringify`, `postMessage` y `structuredClone` aceptan. Nunca lanza excepciones ante entradas hostiles.

| opción | por defecto | significado |
| --- | --- | --- |
| `maxDepth` | `32` | Límite de anidamiento. Los contenedores más profundos pasan a ser `"[Object]"`, `"[Array]"`, `"[Map]"` o `"[Set]"`; los errores más profundos conservan solo clase, name y message. |
| `maxNodes` | `10000` | Total de contenedores y errores copiados antes de aplicar el mismo recorte. |
| `maxLength` | `Infinity` | String más largo que se conserva. Los más largos se cortan y terminan en `...`. |
| `maxItems` | `Infinity` | Máximo de elementos de array, claves de objeto y entradas de Map o Set copiados por contenedor. |
| `stack` | `true` | Incluir stack traces. Pasa `false` antes de enviar errores a clientes no confiables. |
| `toJSON` | `true` | Respetar los métodos `toJSON()`. En un error, el objeto devuelto reemplaza las propiedades propias enumerables. |
| `classes` | `[]` | Clases de error extra reconocidas solo en esta llamada. |

Un límite negativo o no numérico lanza un `RangeError`; cualquier cosa en `classes` que no sea una clase con nombre lanza un `TypeError`. Son errores de programación, no problemas de la entrada.

### `deserialize(data, options?)`

Reconstruye un valor producido por `serialize()`. Los errores vuelven como objetos de error reales, con el prototipo correcto. Los constructores nunca se ejecutan, así que los argumentos obligatorios del constructor no importan. Las clases desconocidas vuelven como la clase conocida más cercana (normalmente `Error`) con el `name` original. Nunca lanza excepciones ante entradas hostiles.

| opción | por defecto | significado |
| --- | --- | --- |
| `maxDepth` | `256` | Límite de anidamiento. Los valores más profundos pasan a ser `undefined`. Mantenlo al menos tan alto como el `maxDepth` del serializador. |
| `classes` | `[]` | Clases de error extra reconocidas solo en esta llamada. |

### `register(ErrorClass, name?)`

Registra una clase de error propia con el nombre `name` (por defecto, el nombre de la clase) para que `deserialize()` pueda reconstruir sus instancias. Devuelve la clase. Registra las mismas clases en ambos lados. Los errores nativos siempre se conocen: `Error`, `TypeError`, `RangeError`, `ReferenceError`, `SyntaxError`, `EvalError`, `URIError`, `AggregateError`, `SuppressedError` (donde exista) y `DOMException`.

### `unregister(classOrName)`

Quita una clase registrada, por clase o por nombre. Devuelve `true` cuando se quitó algo.

### `isError(value)`

`true` para objetos de error reales, los que tienen la ranura interna `[[ErrorData]]`, incluidos los errores de otros realms como contextos `node:vm` e iframes. Usa el [`Error.isError`](https://tc39.es/proposal-is-error/) nativo cuando el runtime lo tiene. El fallback comprueba `Object.prototype.toString` cuando el valor no tiene un `Symbol.toStringTag` propio de tipo string y, si no, recurre a `structuredClone`, que solo clona como errores a los errores reales. Los objetos que solo heredan de `Error.prototype` no son errores.

## El formato en la red

Un error se convierte en un objeto con `$error` (la clave del registro), `name`, `message`, `stack` y solo los campos que realmente tenía:

```json
{
  "$error": "HttpError",
  "name": "HttpError",
  "message": "checkout failed",
  "stack": "HttpError: checkout failed\n    at ...",
  "cause": { "$error": "TypeError", "name": "TypeError", "message": "fetch failed", "stack": "..." },
  "props": { "name": "HttpError", "status": 502 }
}
```

- `cause`, `errors` (AggregateError), `error` y `suppressed` (SuppressedError) solo se escriben cuando son propiedades propias del error.
- `props` guarda las propiedades propias enumerables, o el resultado de `toJSON()`.
- `code` se escribe en DOMException para que sea legible; a la vuelta, el name decide el code.
- Los valores que JSON no puede representar pasan a ser pequeños registros: `{ "$value": "undefined" }`, `NaN`, `Infinity`, `-Infinity`, `-0`, `bigint`, `Date`, `RegExp`, `Map` y `Set`.
- Los ciclos y las referencias compartidas pasan a ser `{ "$ref": n }`, donde `n` es la posición del contenedor de destino en un recorrido en profundidad. Vuelven con la misma identidad.
- Un objeto plano cuyas claves coinciden con estas marcas se envuelve en `{ "$escape": ... }`, así los datos nunca se convierten en un error por accidente.
- Las funciones pasan a ser `"[Function: name]"` y los símbolos `"Symbol(description)"`.

## Notas de comportamiento

- Las propiedades propias enumerables vuelven enumerables; `message`, `stack`, `cause`, `errors`, `error` y `suppressed` vuelven no enumerables, como las crea el lenguaje ([ECMA-262 InstallErrorCause](https://tc39.es/ecma262/#sec-installerrorcause), [AggregateError](https://tc39.es/ecma262/#sec-aggregate-error-objects)).
- Un error que nunca tuvo stack vuelve sin stack; el error reconstruido nunca recibe un stack nuevo del lugar donde se ejecutó `deserialize`.
- Los getters que lanzan excepciones, los proxies revocados y las trampas de prototipo se omiten, nunca terminan en una excepción. Un getter de `message` que lanza se convierte en un mensaje ausente.
- Las claves `__proto__` se guardan y se restauran como datos normales con `Object.defineProperty`, así que no pueden cambiar un prototipo.
- Un string lanzado vuelve como el mismo string. Nada se envuelve en un error falso.

## Comparado con structuredClone

Comprobado en Node 24 por `test/structured-clone.test.js`.

| Tras la ida y vuelta | faultferry | structuredClone |
| --- | --- | --- |
| Salida | Valor apto para JSON, cualquier transporte | Solo canales de clonación estructurada, sin texto |
| Instancia de clase propia | La misma clase (registrada) | `Error` a secas |
| `errors` de AggregateError | Se conserva | Se pierde, vuelve como `Error` |
| SuppressedError | Se conserva | Se pierde |
| Propiedades propias (`status`, `code`) | Se conservan | Se descartan |
| cause circular | Se conserva | Se conserva |
| name y code de DOMException | Se conservan | Se conservan |
| Función en una cause o prop | Pasa a ser `"[Function: name]"` | Lanza `DataCloneError` |
| Proxy en cualquier parte del grafo | Se lee con seguridad o se omite | Lanza `DataCloneError` |
| Getter de `message` que lanza | Se omite | Lanza excepción |

## ¿Por qué no serialize-error?

serialize-error es el paquete veterano para esta tarea. faultferry toma decisiones distintas, todas comprobadas con serialize-error 13.1.0 en Node 24 en una carpeta de pruebas:

- Allí una cause circular se convierte en el string `"[Circular]"`; aquí se restaura como el mismo objeto.
- Allí las referencias compartidas se duplican; aquí conservan su identidad.
- Allí un DOMException vuelve como un Error a secas con `name` y `code`; aquí es un DOMException.
- Allí se pierden `error` y `suppressed` de SuppressedError; aquí se conservan.
- Allí los strings lanzados se envuelven en `NonError`; aquí siguen siendo strings. Allí `undefined` se descarta, `NaN` pasa a ser `null`, BigInt pasa a ser `"10n"` y Date pasa a ser string; aquí vuelven como los mismos valores.
- Un getter de propiedad propia que lanza, o un proxy revocado, hace que serialize-error lance una excepción; faultferry nunca lanza por culpa de la entrada.
- Las clases propias necesitan `addKnownErrorConstructor` allí y `register` aquí; ambas formas funcionan.

serialize-error tiene muchos más usuarios y una trayectoria más larga. Si su formato de salida ya encaja en tu sistema, es una buena elección.

## Benchmarks

`npm run bench`, operaciones por segundo, mediana de cinco ejecuciones, más es mejor. Node 24.16.0, AMD Ryzen 7 7800X3D, Windows x64, 2026-12-04.

| caso | faultferry serialize | serialize-error serialize | faultferry deserialize | serialize-error deserialize | structuredClone (sin JSON) |
| --- | ---: | ---: | ---: | ---: | ---: |
| simple TypeError | 1.65M | 893k | 548k | 143k | 697k |
| cause chain x6 | 319k | 160k | 98k | 10k | 193k |
| error with props | 821k | 426k | 313k | 121k | 757k |
| AggregateError x20 | 68k | 40k | 22k | 3k | 638k |

Serialize incluye `JSON.stringify`; deserialize incluye `JSON.parse`. structuredClone no produce JSON y descarta los miembros de AggregateError, por eso es tan rápido en ese caso. serialize-error se instala solo para el benchmark y no es una dependencia.

## Tamaño

4.7 kB con gzip, sin comentarios ni espacios (7.0 kB con gzip tal como se publica, con JSDoc). `npm run size` muestra las cifras. Cero dependencias en tiempo de ejecución, `sideEffects: false`.

## Compatibilidad

Node.js 18 o posterior (probado con 18, 20, 22 y 24 en CI, en Linux, Windows y macOS), Bun y Deno (smoke tests en CI), navegadores modernos, Web Workers y Service Workers. El soporte de `SuppressedError` se activa donde el runtime lo tiene.

## Preguntas frecuentes

**¿Por qué `JSON.stringify(error)` devuelve `{}`?** `message`, `stack` y `cause` son propiedades propias no enumerables, y `JSON.stringify` solo escribe las enumerables. `serialize(error)` copia antes esos campos a un objeto plano, y `deserialize` convierte ese objeto otra vez en un error real.

**¿Es seguro deserializar datos que llegan de la red?** `deserialize` nunca llama a constructores ni a getters de los datos, nunca cambia prototipos y trata las claves `__proto__` como datos normales. Solo construye las clases que registraste. Pasa `stack: false` al serializar para clientes no confiables.

**¿Qué pasa con una clase propia sin registrar?** Viaja como su ancestro conocido más cercano y conserva el nombre, así que un `HttpError` sin registrar vuelve como un `Error` llamado `HttpError` con todas sus propiedades.

**¿Funciona con errores de `node:vm` o de iframes?** Sí. Las clases nativas de otro realm se reconocen por su nombre, e `isError` comprueba la ranura interna de error en lugar de `instanceof`.

**¿Puedo usarlo con `postMessage` sin JSON?** Sí. La salida de `serialize` es un valor plano, así que puede pasar directamente por `postMessage` o `structuredClone`.

## Sitio web

El sitio de `docs/` lo genera `scripts/build-site.mjs` a partir de `site/`. Hecho con [Monsoon](https://github.com/kwy404/monsoon), [Voodoo.js](https://github.com/kwy404/Voodoo.js) y [glyphfox](https://github.com/kwy404/glyphfox). Ejecuta `npm run site` y `npm run serve` para verlo en local.

## Licencia

[MIT](../LICENSE), Alexandre Kohler.
