<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/banner-dark.svg">
  <img alt="faultferry: エラーをプロセス間で送り、そのままの形で受け取る" src="../assets/banner-light.svg" width="100%">
</picture>

[English](../README.md) | [Português (Brasil)](README.pt.md) | [Español](README.es.md) | **日本語**

[![CI](https://github.com/kwy404/faultferry/actions/workflows/ci.yml/badge.svg)](https://github.com/kwy404/faultferry/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/faultferry.svg)](https://www.npmjs.com/package/faultferry)
[![gzip size](https://img.shields.io/badge/gzip-4.7%20kB-e5484d.svg)](#サイズ)
[![dependencies](https://img.shields.io/badge/dependencies-0-2f9e6e.svg)](../package.json)
[![types](https://img.shields.io/badge/types-included-3aa6b9.svg)](../index.d.ts)
[![license](https://img.shields.io/badge/license-MIT-a0673f.svg)](../LICENSE)

**JavaScript のエラーをプレーンな JSON にシリアライズし、正確に元へ戻します。** faultferry はクラス、メッセージ、stack、cause チェーン (循環を含む)、AggregateError、SuppressedError、DOMException、独自のエラークラス、エラー以外の throw された値を保つので、エラーをプロセス間で送り、そのままの形で受け取れます。

`JSON.stringify(new Error('boom'))` の結果は `{}` です。Worker、子プロセス、HTTP、メッセージキューはデータを運ぶだけでエラーは運ばないため、クラスも cause チェーンも独自フィールドも途中で失われます。faultferry は throw されたあらゆる値をプレーンな JSON に変換し、受け取った側で組み立て直します。クラス、メッセージ、stack、cause チェーン (循環を含む)、AggregateError のメンバー、SuppressedError のフィールド、DOMException の name と code、独自プロパティがそのまま戻ります。悪意のある入力でも例外を投げず、依存関係もありません。

Web サイトとライブプレイグラウンド: https://kwy404.github.io/faultferry/ja/

## インストール

```sh
npm i faultferry
```

ESM と CommonJS のビルド、手書きの TypeScript 型定義付き。Node.js 18 以降、Bun、Deno、モダンブラウザで動きます。

## クイックスタート

```js
import { serialize, deserialize, register } from 'faultferry';

class HttpError extends Error {
  constructor(message, status, options) {
    super(message, options);
    this.name = 'HttpError';
    this.status = status;
  }
}
register(HttpError); // 送る側と受け取る側の両方で

const error = new HttpError('checkout failed', 502, { cause: new TypeError('fetch failed') });

const wire = JSON.stringify(serialize(error));
const back = deserialize(JSON.parse(wire));

back instanceof HttpError; // true
back.status; // 502
back.cause instanceof TypeError; // true
back.stack === error.stack; // true
```

Worker をまたぐ場合:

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

サーバーからブラウザへ、スタックトレースを漏らさずに送る場合:

```js
app.use((error, req, res, next) => {
  res.status(error.status ?? 500).json(serialize(error, { stack: false, maxDepth: 8 }));
});
```

## API

### `serialize(value, options?)`

任意の値 (通常は throw されたもの) を、`JSON.stringify`、`postMessage`、`structuredClone` がそのまま受け付けるプレーンな値に変換します。悪意のある入力でも例外を投げません。

| オプション | 既定値 | 意味 |
| --- | --- | --- |
| `maxDepth` | `32` | ネストの上限。それより深いコンテナは `"[Object]"`、`"[Array]"`、`"[Map]"`、`"[Set]"` になり、深いエラーはクラス、name、message だけを残します。 |
| `maxNodes` | `10000` | 同じ切り詰めが始まるまでにコピーするコンテナとエラーの総数。 |
| `maxLength` | `Infinity` | 残す文字列の最大長。長い文字列は切り詰められ、末尾が `...` になります。 |
| `maxItems` | `Infinity` | コンテナごとにコピーする配列要素、オブジェクトのキー、Map や Set のエントリの最大数。 |
| `stack` | `true` | スタックトレースを含めるかどうか。信頼できないクライアントにエラーを送る前には `false` を渡してください。 |
| `toJSON` | `true` | `toJSON()` メソッドを尊重するかどうか。エラーの場合、返されたオブジェクトが列挙可能な独自プロパティの代わりになります。 |
| `classes` | `[]` | この呼び出しでのみ認識する追加のエラークラス。 |

負の値や数値でない上限は `RangeError` を投げ、`classes` に名前付きクラス以外が含まれると `TypeError` を投げます。これらは入力の問題ではなく、プログラムの誤りです。

### `deserialize(data, options?)`

`serialize()` が作った値を組み立て直します。エラーは正しいプロトタイプを持つ本物のエラーオブジェクトとして戻ります。コンストラクタは呼ばれないため、必須の引数があっても問題ありません。未知のクラスは、最も近い既知のクラス (通常は `Error`) として元の `name` を持って戻ります。悪意のある入力でも例外を投げません。

| オプション | 既定値 | 意味 |
| --- | --- | --- |
| `maxDepth` | `256` | ネストの上限。それより深い値は `undefined` になります。シリアライズ側の `maxDepth` 以上にしておいてください。 |
| `classes` | `[]` | この呼び出しでのみ認識する追加のエラークラス。 |

### `register(ErrorClass, name?)`

独自のエラークラスを `name` (既定ではクラス名) で登録し、`deserialize()` がそのインスタンスを組み立て直せるようにします。戻り値はクラス自身です。送る側と受け取る側で同じクラスを登録してください。組み込みのエラーは常に認識されます: `Error`、`TypeError`、`RangeError`、`ReferenceError`、`SyntaxError`、`EvalError`、`URIError`、`AggregateError`、`SuppressedError` (存在する環境のみ)、`DOMException`。

### `unregister(classOrName)`

登録したクラスを、クラスまたは名前で削除します。何かを削除したときは `true` を返します。

### `isError(value)`

内部スロット `[[ErrorData]]` を持つ本物のエラーオブジェクトなら `true` を返します。`node:vm` のコンテキストや iframe など、別の realm から来たエラーにも対応します。ランタイムにネイティブの [`Error.isError`](https://tc39.es/proposal-is-error/) があればそれを使います。フォールバックでは、値が文字列型の独自 `Symbol.toStringTag` を持たない場合は `Object.prototype.toString` を確認し、持つ場合は本物のエラーだけをエラーとして複製する `structuredClone` に判定を任せます。`Error.prototype` を継承しているだけのオブジェクトはエラーではありません。

## 転送フォーマット

エラーは `$error` (登録キー)、`name`、`message`、`stack` と、実際に持っていたフィールドだけを持つオブジェクトになります:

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

- `cause`、`errors` (AggregateError)、`error` と `suppressed` (SuppressedError) は、エラー自身の独自プロパティである場合にだけ書き出されます。
- `props` には列挙可能な独自プロパティ、または `toJSON()` の結果が入ります。
- DOMException では読みやすさのために `code` を書き出しますが、復元時の code は name で決まります。
- JSON で表せない値は小さなレコードになります: `{ "$value": "undefined" }`、`NaN`、`Infinity`、`-Infinity`、`-0`、`bigint`、`Date`、`RegExp`、`Map`、`Set`。
- 循環参照と共有参照は `{ "$ref": n }` になります。`n` は深さ優先でたどったときの参照先コンテナの位置です。復元すると同じ同一性を持ちます。
- キーがこれらの目印と重なるプレーンなオブジェクトは `{ "$escape": ... }` で包まれるため、データが誤ってエラーになることはありません。
- 関数は `"[Function: name]"`、シンボルは `"Symbol(description)"` になります。

## 動作に関する注意

- 列挙可能な独自プロパティは列挙可能なまま戻り、`message`、`stack`、`cause`、`errors`、`error`、`suppressed` は言語が作るときと同じく列挙不可で戻ります ([ECMA-262 InstallErrorCause](https://tc39.es/ecma262/#sec-installerrorcause)、[AggregateError](https://tc39.es/ecma262/#sec-aggregate-error-objects))。
- もともと stack を持たないエラーは stack なしで戻ります。`deserialize` を実行した場所の新しい stack が付くことはありません。
- 例外を投げる getter、無効化された Proxy、プロトタイプのトラップはスキップされ、例外にはなりません。例外を投げる `message` の getter は、message がないものとして扱われます。
- `__proto__` キーは `Object.defineProperty` で普通のデータとして保存、復元されるため、プロトタイプを書き換えることはできません。
- throw された文字列は同じ文字列として戻ります。偽のエラーで包むことはしません。

## structuredClone との比較

Node 24 上で `test/structured-clone.test.js` によって確認しています。

| 往復したあと | faultferry | structuredClone |
| --- | --- | --- |
| 出力 | JSON として安全な値、どんな経路でも可 | 構造化複製のチャネルのみ、テキストにならない |
| 独自クラスのインスタンス | 同じクラス (登録済みの場合) | ただの `Error` |
| AggregateError の `errors` | 保持 | 失われ、`Error` として戻る |
| SuppressedError | 保持 | 失われる |
| 独自プロパティ (`status`、`code`) | 保持 | 捨てられる |
| 循環する cause | 保持 | 保持 |
| DOMException の name と code | 保持 | 保持 |
| cause やプロパティ内の関数 | `"[Function: name]"` になる | `DataCloneError` を投げる |
| グラフ内の Proxy | 安全に読むかスキップ | `DataCloneError` を投げる |
| 例外を投げる `message` の getter | スキップ | 例外を投げる |

## serialize-error ではだめなの?

serialize-error はこの用途で長く使われてきたパッケージです。faultferry は異なる選択をしています。以下はすべて、作業用フォルダで Node 24 と serialize-error 13.1.0 を使って確認しました:

- あちらでは循環する cause は文字列 `"[Circular]"` になりますが、こちらでは同じオブジェクトとして復元されます。
- あちらでは共有参照は複製されますが、こちらでは同一性が保たれます。
- あちらでは DOMException は `name` と `code` を持つただの Error として戻りますが、こちらでは DOMException のままです。
- あちらでは SuppressedError の `error` と `suppressed` が失われますが、こちらでは保持されます。
- あちらでは throw された文字列は `NonError` で包まれますが、こちらでは文字列のままです。あちらでは `undefined` は捨てられ、`NaN` は `null` に、BigInt は `"10n"` に、Date は文字列になりますが、こちらでは同じ値として戻ります。
- 例外を投げる独自プロパティの getter や無効化された Proxy があると serialize-error は例外を投げますが、faultferry は入力が原因で例外を投げることはありません。
- 独自クラスには、あちらでは `addKnownErrorConstructor`、こちらでは `register` が必要です。どちらも機能します。

serialize-error のほうが利用者がはるかに多く、実績も長いです。その出力フォーマットがすでにシステムに合っているなら、十分によい選択です。

## ベンチマーク

`npm run bench`、1 秒あたりの操作回数、5 回計測した中央値、大きいほど高速です。Node 24.16.0、AMD Ryzen 7 7800X3D、Windows x64、2026-12-04。

| ケース | faultferry serialize | serialize-error serialize | faultferry deserialize | serialize-error deserialize | structuredClone (JSON なし) |
| --- | ---: | ---: | ---: | ---: | ---: |
| simple TypeError | 1.65M | 893k | 548k | 143k | 697k |
| cause chain x6 | 319k | 160k | 98k | 10k | 193k |
| error with props | 821k | 426k | 313k | 121k | 757k |
| AggregateError x20 | 68k | 40k | 22k | 3k | 638k |

serialize には `JSON.stringify`、deserialize には `JSON.parse` が含まれます。structuredClone は JSON を出力せず AggregateError のメンバーも捨てるため、そのケースでは非常に速くなります。serialize-error はベンチマークのためだけにインストールしており、依存関係ではありません。

## サイズ

コメントと空白を除去して gzip 後 4.7 kB (JSDoc を含む公開時のファイルは gzip 後 7.0 kB)。`npm run size` で数値を確認できます。ランタイム依存関係はゼロ、`sideEffects: false` です。

## 互換性

Node.js 18 以降 (CI で 18、20、22、24 を Linux、Windows、macOS 上でテスト)、Bun と Deno (CI でスモークテスト)、モダンブラウザ、Web Worker、Service Worker。`SuppressedError` への対応は、ランタイムがサポートしている場合に有効になります。

## よくある質問

**`JSON.stringify(error)` が `{}` になるのはなぜ?** `message`、`stack`、`cause` は列挙可能ではない独自プロパティで、`JSON.stringify` は列挙可能なプロパティしか書き出さないからです。`serialize(error)` はそれらのフィールドを先にプレーンなオブジェクトへコピーし、`deserialize` がそのオブジェクトを本物のエラーに戻します。

**ネットワークから来たデータを deserialize しても安全?** `deserialize` はデータ内のコンストラクタや getter を呼ばず、プロトタイプも書き換えず、`__proto__` キーはただのデータとして扱います。組み立てるのは登録したクラスだけです。信頼できないクライアント向けにシリアライズするときは `stack: false` を渡してください。

**登録していない独自クラスはどうなる?** 最も近い既知の祖先クラスとして運ばれ、名前は保たれます。登録していない `HttpError` は、`HttpError` という名前を持ち、すべてのプロパティを備えた `Error` として戻ります。

**`node:vm` や iframe のエラーにも使える?** はい。別の realm のネイティブクラスは名前で認識され、`isError` は `instanceof` ではなく内部のエラースロットを調べます。

**JSON を使わずに `postMessage` で送れる?** はい。`serialize` の出力はプレーンな値なので、そのまま `postMessage` や `structuredClone` に渡せます。

## Web サイト

`docs/` の Web サイトは、`site/` をもとに `scripts/build-site.mjs` で生成しています。[Monsoon](https://github.com/kwy404/monsoon)、[Voodoo.js](https://github.com/kwy404/Voodoo.js)、[glyphfox](https://github.com/kwy404/glyphfox) で構築。`npm run site` と `npm run serve` でプレビューできます。

## ライセンス

[MIT](../LICENSE)、Alexandre Kohler.
