// Mock Sendlark API for the challenge. Run: node sendlark-server.js [port] [--real]
// Node 18 or newer, no packages. Data lives in memory: restart to reset.
// Without --real it is the calm system that inbox-api-notes.md describes (Step 1). With --real it behaves like the live provider on a busy day (Step 2).
// This project uses ES modules; createRequire preserves the documented node command.
import { createRequire } from 'node:module'
const nodeRequire = createRequire(import.meta.url)
//
// The mock itself is packed below so that this file does not read like a list of what the live system does: you find
// that out by using it, as you would with the real platform. It is ordinary JavaScript, and it can load only these
// Node modules: http. If you prefer not to run code you have not read, run it in a container: it needs nothing but Node.
const ALLOWED = ["http"]
const load = (m) => { if (!ALLOWED.includes(m)) throw new Error(m + ' is not available to the mock'); return nodeRequire(m) }
const PACKED = [
  "eJylGGtz2sb2O7/ihGktqRZCAvyil3jS2yT1bRoyse90Orbr2UgH2EbaJbsLhDr89ztntQIBJu30",
  "+gPy7p497+emUmgDE2OmMACFn2Zcoe/R2gsajdSevhu+v4EBvJ0VH1D5UyVT1DpiajyPRlxkvs8C",
  "GDyH9u932fE37cigNj4LggC+fIFeEscOzfuXL97AALbuc5Hmswy177VaClnuBQ7455e/wQA8jSLL",
  "mfrYyrCQrY+49Nz5v4dvX129hgE8NtNcasya/dvmca931uv1kvj0rHveDMv16WlyGifxWbU+P+8k",
  "3d7ZqVufdDvdTtxJem592olPut3Ti7ha9zon52fxyUXzPmzqXC7WhE7Oz+Pzi/MeHYxy9nG5Pjnr",
  "niRJpxvTiZBmKH6dMKPZdFpBnMSdi+TkrNMhCDYz8pWSxfp67O5XHCe9s7jT6VUc9zoXvbjXu7CX",
  "ufggZ4Kkf2yOLJI9HGY5xWa/afCzoRV9+s2fMM/lJVxpYGIpBYKZoMLLZtgsuNAvxrLZ78VhM2V5",
  "0ewbNcNVuE2gxtSTBK5AIGZgJKQTJsYIxRKkylDBNEemsU6pm/w/lH5CBYIVCFyDFCQIjLjSBgrU",
  "mo23Ka1lGrFc75Gq+YojxYsSQ0lLzPK8hq3T+Sq2mqc9yfjNhImPsJSzZ3UWk68iPYvji5j+DmqD",
  "h6QIM+EaXqEScAQ3E65NvmPcbSL3qyqu3gyvX/4IAxC4gGs0fhloURlkVXRevxn+ug9D0VFBvHrz",
  "4uff9kFsnFQwb4c3D8O3+0BbIbPOQs6a2sH/wqZ+hUjh6KltS+waUdRIVGfasGJKl27v3Y6LJBi4",
  "3BK5jWjEc4PK9wub5WwW+/IFioj0F0QFm/p+EQK3p/4j8KwPHhcPHhyDn8RxDMfAgxA0fupDtQ6B",
  "bNqHIqJvCGRKWtE3BDKlXeFnE4LCFPkcsxemb8X4kRn06ScScuEH0IIicnaF7+CUnCOIjLy6Hl4b",
  "xcXYD2AVBI0cDfEAgzUTTr4cxdhMnBYWjBsYgF9oKw/Re6dkwTX6vkIt8znaA43mhhcoZ6baDqHQ",
  "QdBojGYiNVwKYFl2VZLwnZD42QTw2ABwFqX0vaUvjZ/C8qeuFroHl+DR1wOCpqD0Kj3Z4y9fwAbn",
  "09ra00cDrC6OB5A0YK2J6UxP/CJoACg0MyWgaKwafAQ+GT0gma+EQTVnue9bLdREdE5TJfNbQv8t",
  "7Ow6Xd+H4F3pTUaUArjRsGDLSy8IoVuacCYUjvy6RuccF+SGGxWyMZK1drwhVcgMZgG0ra0bANb4",
  "hpkZubz3aYYzzDy3j0pJRVpwgsLRkQvNaMK0X0RGBgEZagQ+0Xs+gC6tN/hGjOeYed+XqGhHSPMg",
  "xcPCBbEHK6tzzDXW8SQnwQbNmm/4FrowGAwgJqsrZJm1eoY5n6MqGd/FVEf0dchOHVKjMN7G3sMP",
  "f2BqIqY1HwsXy0XEsxCMtAEpd4OzRBXCbJoR61/3utAp6BIe3X8r6MPjKmisalamnoeCaoP8g8yW",
  "IUyQZah0aX6FOloobvAnZJlfAe7y76VSGBSmRYHk9cFj02nOU0Z02n9oKbwQPJZSP9YiUCXzFstz",
  "uWhJxcdc0JXvPGK8Ih442sTjf66HbyNtpeOjpU9cBiTKWhIy3Q8yW/oKP1VsWz0fTCsEU3qlYgsy",
  "kGc3FH6KpPC9jBnmheCnJbAFOh5ACqtgCw5FRmAOyqglwZZkfLpzCZb3KVPabgSlGWAFKTPpBHwM",
  "ajcosdCZJVIaixpk567XqOaofKaXIgWSlHKQXktTxulM5a4I/ff9GwKKZioPwTba/XY7lynLJ1Ib",
  "L3CBSCAFmonMbCR4w3c3V8O3117gVLRt/07cC+Hxb5jykLmdea2LzMxEKv6ndZIQtjzo0PWSU3v9",
  "9cubEN4Nr2+8jVGszSuvsUqsSelIR1t04RkJ/QMyhQqoMvz88regwrQJkF6ckNypzLAP3kxUODCz",
  "1A/osuTu6IisEk2Zmdju0R61M5y3XTlY67o0Ibk35VpmS+SWa9tJ53FVl3bDY4d4rBUKwmOrPl3a",
  "rRrxfRntNrtYlmYiwxEXmFEutF277e+2unZKj+tbQangA7K/fnlQ9HlyQHI2Mqg2A6DLZ4RBI1Pp",
  "5B1TrNDRGI3vWVjPKsTzgkjhNGcp+rbAh7Rlj+Ia9pwXtuX4hZkJ9TF++Q/77Dt6TxOy1xy6JA4h",
  "CUJI4qCGeKRQT2AAT/dxRUQV+nkpXP3atKyp9nakc56iH4cllyVYuw03E4ScaQNmohA3rSnLyS+W",
  "sC5AwBSSL1ClZlyEoCUwmMo8B4FzVFBwrZHmFozqGidgGEBVjksLXH5VlH8NnCyO6VaXstrtfQ2t",
  "nJGiLfIolSJlxidpqya23sGWVe+fNalFtFnZ1vNAXMQUu5Xu+sRdCMJiJa5crwSXdnVb32pBch/x",
  "DPrwl05Iudsl7n+SDuZJu2JwJyiEpPq0abzs0WLCcwS/HC4qbo+OLHDLzRy38T08t31Z4HYiPeEj",
  "41C4LduKCpqnaLPemm0jf06dz35e7FzU8iLNZQ+ZXAhbyR+ppTJq2Sq11AcvWafqrUz3RKJbM1OC",
  "DAZQ1sYnGOjUGOBiznJOJdkpsw8ehZDFwjUIacBClGV5zQ5RImeTI5feZFkXyp7DI/s+a/9+R3Px",
  "XfZ4saoenxxw8HcZexA20xymS8l4j/L6KDKKF/5fU8NiapYP5RSz2tZliWdt09I7/gKdkfIhl2JM",
  "amWf3Wy5izfNOQrzHkfkOjQn255+++gpzjtxJyzhKaJ24fecsnw22OD+O8pfcJHJxUP5srDnG+lM",
  "G1mgKvPsQkmDUEhFJY8J6PRgImdKAxvLbX+pOLIPEFsM0e6z9ZvADq+Pm9eCiGXZ+uT7fSlO4u52",
  "0zFnPGcfciQ+YFULJE6vCV6hx+VjQG1KO17nvUjzP7Fkf7OFxqf0S6m4HD0cO1XWXbtMCG5m6tdS",
  "0XY0l0m/RFXOCf31BOi43feWoLS93rN9SPj2tU0PQjsaLdMH/fjJCfnzoTLQWeO0KdpxLagI1zNy",
  "VFBr7rd/v2vPk7t1Wr5r+6Tgu+w4+KZ9qHuuuh4pcDuL0xPEWu3k6VLgbXK/xWsBl7tlyw3iVGDr",
  "zWiv5hc0AY9sM1UrP080sIfvrIIo59qg8OkBvhpniG+ZY5TLse/9ItOPcO3eyOHFuyt6StidKfrk",
  "fPYN/9gZ7BI80hHLoZAZBna6Bp/es9xGEASN/wGJG3TL",
].join('')
const code = nodeRequire('zlib').inflateSync(Buffer.from(PACKED, 'base64')).toString('utf8')
new Function('require', 'process', code + '\n//# sourceURL=sendlark-server.js')(load, process)
