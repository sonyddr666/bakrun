# Contrato da API `window.BJ` (`js/bj-core.js`)

Todos os módulos `js/bj-*.js` são scripts clássicos carregados após `index_(5)` (e seu script `mv`).

## Ciclo de vida
- `BJ.module(name, def)`: registra módulo. No `DOMContentLoaded`, `bj-core` chama `init()` de cada módulo na ordem registrada (em `try/catch`) e depois emite `BJ.emit('boot')`.
- Namespaces pré-criados com stubs: `BJ.items`, `BJ.props`, `BJ.energy`, `BJ.entities`, `BJ.worlds`, `BJ.regua`, `BJ.npcs`, `BJ.ui`, `BJ.player`, `BJ.debug`. Cada módulo usa `Object.assign(BJ.<nome>, { ... })`.

## Eventos (`BJ.on(ev, fn)`, `BJ.off(ev, fn)`, `BJ.emit(ev, payload)`)
- `boot`, `newgame`, `loaded`, `enterRegua`
- `enterWorld` `{ worldId, plugUid, variant, distance, layer }`
- `leaveWorld` `{ reason: 'door'|'death'|'fire'|'redButton'|'exitAlt' }`
- `inventoryChanged`, `itemPicked` `{ id }`, `itemUsed` `{ id }`
- `wattsChanged`, `heatChanged`, `breakerTrip`, `breakerReset`, `blackoutStart`, `blackoutEnd`
- `photo` `{ targetType, id }`, `catalogUnlocked` `{ id }`
- `orderAccepted` `{ id }`, `orderCompleted` `{ id }`, `objectiveProgress` `{ done, total }`
- `upgradeBought` `{ id }`, `creditsChanged`
- `playerHurt` `{ amount, source }`, `playerDeath` `{ source }`
- `mazeRebuilt`, `lure` `{ pos }`

## Estado (`BJ.state`, serializável)
```js
{
  started: false,
  mode: 'menu', // 'menu' | 'regua' | 'world'
  day: 1,
  flag: 'verde', // 'verde' | 'amarela' | 'vermelha'
  credits: 120,
  inventory: [null, null, null, null, null, null], // tamanho invSize
  invSize: 6,
  stash: {}, // { itemId: qty }
  selectedSlot: 0,
  sockets: [
    { amp: 10, plugs: [], burned: false },
    { amp: 10, plugs: [], burned: false },
    { amp: 10, plugs: [], burned: false },
    { amp: 20, plugs: [], burned: false },
    { amp: 10, plugs: [], burned: false },
    { amp: 10, plugs: [], burned: false } // índice 5 aceita 2 plugues com benjamim_t
  ],
  plugs: {}, // { uid: { uid, worldId, seed, pins: 2|3, amp: 10|20, volt: 127|220, distance: 'D1'|'D2'|'D3', variant: null|'V01'.., rarity, burned } }
  currentWorld: null, // { worldId, plugUid, seed, variant, distance, layer, fusedWith, runLoot: [], objective: { done, total } }
  watts: 0,
  maxWatts: 1270,
  heat: 0,
  breakerTripped: false,
  catalog: {}, // { id: { seen, photos } }
  tapes: [],
  notes: [],
  upgrades: {},
  orders: { active: null, done: [] },
  worldsCompleted: {},
  stats: { deaths: 0, photos: 0, itemsFound: 0, playTime: 0 },
  settings: { comfort: false, flicker: true, sensitivity: 1, volume: 0.8, fov: 75, vhs: 0.15 },
  npc: {},
  tutorial: {}
}
```

## Save
- `BJ.save()` / `BJ.load()` / `BJ.hasSave()` / `BJ.newGame()`
- Chave `localStorage`: `benjamim_save_v1`.
- Ao carregar, sempre retorna para o modo `'regua'`.

## Utilitários
- `BJ.rng(seed)` → função `() => [0,1)` (mulberry32)
- `BJ.hash(str)` → uint32
- `BJ.withSeededRandom(seed, fn)` → troca `Math.random` temporariamente e restaura em `finally`
- `BJ.clamp(v, min, max)`, `BJ.lerp(a, b, t)`, `BJ.uid()`
- `BJ.toast(text, tone = 'info', ms = 3200)` (`tone`: `info|ok|warn|danger`)
- `BJ.sfx(name)`: `click, pickup, error, plug, unplug, zap, breaker, buy, page, photo, door, hurt, coffee, tape, alarm, hum`

## Assets
- `BJ.tex(key, rx = 1, ry = 1)` → `THREE.Texture` cacheada (`RepeatWrapping`) a partir de `BJ_ASSETS.textures[key]`, com fallback procedural em canvas.
- `BJ.img(slug)` → `'assets/img/' + slug + '.jpg'`
- `BJ.icon(itemId)` → URL da imagem do item em `BJ_ASSETS.items[itemId]` ou data-URI SVG com emoji.
- `BJ.cutout(slugOrUrl)` → `Promise<THREE.CanvasTexture>` removendo fundo claro/xadrez via flood-fill a partir das bordas.

## Cena, Colisores e Interação
- `BJ.REGUA_ORIGIN` = `THREE.Vector3(-2000, 0, -2000)`
- `BJ.reguaRoot` (`THREE.Group`, permanente)
- `BJ.worldRoot` (`THREE.Group`, limpo via `BJ.clearWorldRoot()` com dispose)
- `BJ.addCollider(meshOrBox3, owner = 'regua' | 'world')`
- `BJ.clearColliders(owner)`
- `BJ.interactive(obj3d, { label, verb = 'INTERAGIR', range = 3.2, onUse(obj), enabled?() })`
- `BJ.removeInteractive(obj3d)`
- Hover contínuo por raycast central (<8 m) exibe `#bj-prompt`. `interagir()` (E) e clique esquerdo com pointer lock disparam `onUse`.

## Painéis UI
- `BJ.ui.register(id, { render(el, data), onClose? })`
- `BJ.ui.open(id, data)` / `BJ.ui.close()`
- `BJ.modal` (string id ou `null`)
- Teclas globais (quando `started`, sem modal e `!modoDevAtivo`):
  - `I` inventário, `K` catálogo, `J` ordens, `M` mapa, `N` fitas/bilhetes, `P` foto
  - `1`–`6` selecionar slot, `G` usar item selecionado, `X` largar item selecionado

## Loop, Jogador e Debug
- `BJ.onUpdate(fn(dt, t))`
- `BJ.player.teleport(x, y, z, yaw?)`
- `BJ.player.hurt(amount, source)` (respeita DR equipado/inventário)
- `BJ.player.die(source)`
- `BJ.debug = { regua(), enter(worldId, opts), give(id, qty), credits(n), unlockAll(), screenshotMode() }`
- `?debug=1` exibe contador de FPS.
