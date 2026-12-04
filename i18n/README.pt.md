<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/banner-dark.svg">
  <img alt="faultferry: envie erros entre processos e receba de volta inteiros" src="../assets/banner-light.svg" width="100%">
</picture>

[English](../README.md) | **Português (Brasil)** | [Español](README.es.md) | [日本語](README.ja.md)

[![CI](https://github.com/kwy404/faultferry/actions/workflows/ci.yml/badge.svg)](https://github.com/kwy404/faultferry/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/faultferry.svg)](https://www.npmjs.com/package/faultferry)
[![gzip size](https://img.shields.io/badge/gzip-4.7%20kB-e5484d.svg)](#tamanho)
[![dependencies](https://img.shields.io/badge/dependencies-0-2f9e6e.svg)](../package.json)
[![types](https://img.shields.io/badge/types-included-3aa6b9.svg)](../index.d.ts)
[![license](https://img.shields.io/badge/license-MIT-a0673f.svg)](../LICENSE)

**Serialize erros JavaScript para JSON puro e desserialize de volta, sem perder nada.** O faultferry mantém a classe, a mensagem, o stack, a cadeia de cause (com ciclos), AggregateError, SuppressedError, DOMException, classes de erro próprias e valores lançados que não são erros, para que você envie erros entre processos e receba de volta inteiros.

`JSON.stringify(new Error('boom'))` devolve `{}`. Workers, processos filhos, HTTP e filas de mensagens transportam dados, não erros, então a classe, a cadeia de cause e cada campo próprio se perdem no caminho. O faultferry transforma qualquer valor lançado em JSON puro e o reconstrói do outro lado: mesma classe, mensagem, stack, cadeia de cause (inclusive com ciclos), membros de AggregateError, campos de SuppressedError, name e code de DOMException e propriedades próprias. Ele nunca lança exceção com entradas maliciosas e não tem dependências.

Site e playground ao vivo: https://kwy404.github.io/faultferry/pt/

## Instalação

```sh
npm i faultferry
```

Builds ESM e CommonJS, tipos TypeScript escritos à mão, Node.js 18 ou mais recente, Bun, Deno e navegadores modernos.

## Começo rápido

```js
import { serialize, deserialize, register } from 'faultferry';

class HttpError extends Error {
  constructor(message, status, options) {
    super(message, options);
    this.name = 'HttpError';
    this.status = status;
  }
}
register(HttpError); // nos dois lados

const error = new HttpError('checkout failed', 502, { cause: new TypeError('fetch failed') });

const wire = JSON.stringify(serialize(error));
const back = deserialize(JSON.parse(wire));

back instanceof HttpError; // true
back.status; // 502
back.cause instanceof TypeError; // true
back.stack === error.stack; // true
```

Através de um worker:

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

Do servidor para o navegador, sem vazar stack traces:

```js
app.use((error, req, res, next) => {
  res.status(error.status ?? 500).json(serialize(error, { stack: false, maxDepth: 8 }));
});
```

## API

### `serialize(value, options?)`

Converte qualquer valor, normalmente algo que foi lançado, em um valor simples que `JSON.stringify`, `postMessage` e `structuredClone` aceitam. Nunca lança exceção com entradas maliciosas.

| opção | padrão | significado |
| --- | --- | --- |
| `maxDepth` | `32` | Limite de aninhamento. Contêineres mais fundos viram `"[Object]"`, `"[Array]"`, `"[Map]"` ou `"[Set]"`; erros mais fundos mantêm só classe, name e message. |
| `maxNodes` | `10000` | Total de contêineres e erros copiados antes que o mesmo corte seja aplicado. |
| `maxLength` | `Infinity` | Maior string mantida. Strings maiores são cortadas e terminam com `...`. |
| `maxItems` | `Infinity` | Máximo de itens de array, chaves de objeto e entradas de Map ou Set copiados por contêiner. |
| `stack` | `true` | Incluir stack traces. Passe `false` antes de enviar erros para clientes não confiáveis. |
| `toJSON` | `true` | Respeitar métodos `toJSON()`. Em um erro, o objeto devolvido substitui as propriedades próprias enumeráveis. |
| `classes` | `[]` | Classes de erro extras reconhecidas só nesta chamada. |

Um limite negativo ou não numérico lança `RangeError`; qualquer coisa em `classes` que não seja uma classe com nome lança `TypeError`. Esses são erros de programação, não problemas da entrada.

### `deserialize(data, options?)`

Reconstrói um valor produzido por `serialize()`. Erros voltam como objetos de erro de verdade, com o protótipo certo. Os construtores nunca são chamados, então argumentos obrigatórios do construtor não importam. Classes desconhecidas voltam como a classe conhecida mais próxima (normalmente `Error`) com o `name` original. Nunca lança exceção com entradas maliciosas.

| opção | padrão | significado |
| --- | --- | --- |
| `maxDepth` | `256` | Limite de aninhamento. Valores mais fundos viram `undefined`. Mantenha pelo menos tão alto quanto o `maxDepth` do serializador. |
| `classes` | `[]` | Classes de erro extras reconhecidas só nesta chamada. |

### `register(ErrorClass, name?)`

Registra uma classe de erro própria com o nome `name` (por padrão, o nome da classe) para que `deserialize()` consiga reconstruir suas instâncias. Devolve a classe. Registre as mesmas classes nos dois lados. Os erros nativos são sempre conhecidos: `Error`, `TypeError`, `RangeError`, `ReferenceError`, `SyntaxError`, `EvalError`, `URIError`, `AggregateError`, `SuppressedError` (onde existir) e `DOMException`.

### `unregister(classOrName)`

Remove uma classe registrada, pela classe ou pelo nome. Devolve `true` quando algo foi removido.

### `isError(value)`

`true` para objetos de erro de verdade, os que têm o slot interno `[[ErrorData]]`, inclusive erros de outros realms, como contextos `node:vm` e iframes. Usa o [`Error.isError`](https://tc39.es/proposal-is-error/) nativo quando o runtime tem. O fallback verifica `Object.prototype.toString` quando o valor não tem um `Symbol.toStringTag` próprio do tipo string e, caso contrário, consulta o `structuredClone`, que só clona como erro o que é erro de verdade. Objetos que apenas herdam de `Error.prototype` não são erros.

## O formato na rede

Um erro vira um objeto com `$error` (a chave no registro), `name`, `message`, `stack` e apenas os campos que ele realmente tinha:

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

- `cause`, `errors` (AggregateError), `error` e `suppressed` (SuppressedError) só são escritos quando são propriedades próprias do erro.
- `props` guarda as propriedades próprias enumeráveis, ou o resultado de `toJSON()`.
- `code` é escrito para DOMException por legibilidade; na volta, quem decide o code é o name.
- Valores que o JSON não representa viram pequenos registros: `{ "$value": "undefined" }`, `NaN`, `Infinity`, `-Infinity`, `-0`, `bigint`, `Date`, `RegExp`, `Map` e `Set`.
- Ciclos e referências compartilhadas viram `{ "$ref": n }`, em que `n` é a posição do contêiner de destino em um percurso em profundidade. Eles voltam com a mesma identidade.
- Um objeto simples cujas chaves coincidem com essas marcas é embrulhado em `{ "$escape": ... }`, então dados nunca viram erro por acidente.
- Funções viram `"[Function: name]"` e símbolos viram `"Symbol(description)"`.

## Notas de comportamento

- Propriedades próprias enumeráveis voltam enumeráveis; `message`, `stack`, `cause`, `errors`, `error` e `suppressed` voltam não enumeráveis, como a linguagem as cria ([ECMA-262 InstallErrorCause](https://tc39.es/ecma262/#sec-installerrorcause), [AggregateError](https://tc39.es/ecma262/#sec-aggregate-error-objects)).
- Um erro que nunca teve stack volta sem stack; o erro reconstruído nunca ganha um stack novo do lugar onde o `deserialize` rodou.
- Getters que lançam exceção, proxies revogados e armadilhas de protótipo são ignorados, nunca seguidos de uma exceção. Um getter de `message` que lança exceção vira uma mensagem ausente.
- Chaves `__proto__` são guardadas e restauradas como dados comuns com `Object.defineProperty`, então não conseguem trocar um protótipo.
- Uma string lançada volta como a mesma string. Nada é embrulhado em um erro falso.

## Comparado com structuredClone

Verificado no Node 24 por `test/structured-clone.test.js`.

| Depois da ida e volta | faultferry | structuredClone |
| --- | --- | --- |
| Saída | Valor seguro para JSON, qualquer transporte | Só canais de clonagem estruturada, sem texto |
| Instância de classe própria | Mesma classe (registrada) | `Error` comum |
| `errors` do AggregateError | Mantém | Perde, volta como `Error` |
| SuppressedError | Mantém | Perde |
| Propriedades próprias (`status`, `code`) | Mantém | Descarta |
| cause circular | Mantém | Mantém |
| name e code de DOMException | Mantém | Mantém |
| Função em uma cause ou prop | Vira `"[Function: name]"` | Lança `DataCloneError` |
| Proxy em qualquer lugar do grafo | Lido com segurança ou ignorado | Lança `DataCloneError` |
| Getter de `message` que lança exceção | Ignorado | Lança exceção |

## Por que não o serialize-error?

O serialize-error é o pacote tradicional para essa tarefa. O faultferry faz escolhas diferentes, todas verificadas com o serialize-error 13.1.0 no Node 24 em uma pasta de rascunho:

- Lá, uma cause circular vira a string `"[Circular]"`; aqui ela é restaurada como o mesmo objeto.
- Lá, referências compartilhadas são duplicadas; aqui elas mantêm a identidade.
- Lá, um DOMException volta como Error comum com `name` e `code`; aqui ele é um DOMException.
- Lá, `error` e `suppressed` do SuppressedError se perdem; aqui eles são mantidos.
- Lá, strings lançadas são embrulhadas em `NonError`; aqui continuam strings. Lá, `undefined` é descartado, `NaN` vira `null`, BigInt vira `"10n"` e Date vira string; aqui eles voltam como os mesmos valores.
- Um getter de propriedade própria que lança exceção, ou um proxy revogado, faz o serialize-error lançar exceção; o faultferry nunca lança exceção por causa da entrada.
- Classes próprias precisam de `addKnownErrorConstructor` lá e de `register` aqui; os dois funcionam.

O serialize-error tem uma base de usuários muito maior e um histórico mais longo. Se o formato de saída dele já serve para o seu sistema, ele é uma ótima escolha.

## Benchmarks

`npm run bench`, operações por segundo, mediana de cinco execuções, maior é melhor. Node 24.16.0, AMD Ryzen 7 7800X3D, Windows x64, 2026-12-04.

| caso | faultferry serialize | serialize-error serialize | faultferry deserialize | serialize-error deserialize | structuredClone (sem JSON) |
| --- | ---: | ---: | ---: | ---: | ---: |
| simple TypeError | 1.65M | 893k | 548k | 143k | 697k |
| cause chain x6 | 319k | 160k | 98k | 10k | 193k |
| error with props | 821k | 426k | 313k | 121k | 757k |
| AggregateError x20 | 68k | 40k | 22k | 3k | 638k |

Serialize inclui `JSON.stringify`; deserialize inclui `JSON.parse`. O structuredClone não gera JSON e descarta os membros do AggregateError, por isso é tão rápido nesse caso. O serialize-error é instalado só para o benchmark e não é uma dependência.

## Tamanho

4.7 kB com gzip, sem comentários nem espaços (7.0 kB com gzip como publicado, com JSDoc). `npm run size` mostra os números. Zero dependências em runtime, `sideEffects: false`.

## Compatibilidade

Node.js 18 ou mais recente (testado nas versões 18, 20, 22 e 24 no CI, em Linux, Windows e macOS), Bun e Deno (smoke tests no CI), navegadores modernos, Web Workers e Service Workers. O suporte a `SuppressedError` é ativado onde o runtime o tiver.

## Perguntas frequentes

**Por que `JSON.stringify(error)` devolve `{}`?** `message`, `stack` e `cause` são propriedades próprias não enumeráveis, e o `JSON.stringify` só escreve as enumeráveis. O `serialize(error)` copia esses campos para um objeto simples antes, e o `deserialize` transforma esse objeto de volta em um erro de verdade.

**É seguro desserializar dados vindos da rede?** O `deserialize` nunca chama construtores nem getters dos dados, nunca altera protótipos e trata chaves `__proto__` como dados comuns. Ele só constrói as classes que você registrou. Passe `stack: false` ao serializar para clientes não confiáveis.

**O que acontece com uma classe própria não registrada?** Ela viaja como o ancestral conhecido mais próximo e mantém o nome, então um `HttpError` não registrado volta como um `Error` chamado `HttpError`, com todas as suas propriedades.

**Funciona com erros de `node:vm` ou de iframes?** Sim. Classes nativas de outro realm são reconhecidas pelo nome, e o `isError` verifica o slot interno de erro em vez de `instanceof`.

**Posso usar com `postMessage` sem JSON?** Sim. A saída do `serialize` é um valor simples, então ela pode passar direto por `postMessage` ou `structuredClone`.

## Site

O site em `docs/` é gerado por `scripts/build-site.mjs` a partir de `site/`. Feito com [Monsoon](https://github.com/kwy404/monsoon), [Voodoo.js](https://github.com/kwy404/Voodoo.js) e [glyphfox](https://github.com/kwy404/glyphfox). Rode `npm run site` e `npm run serve` para ver uma prévia.

## Licença

[MIT](../LICENSE), Alexandre Kohler.
