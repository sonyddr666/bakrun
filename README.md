# BENJAMIM — Extensão Multiuniversal

> *"Você vive dentro de uma extensão de tomada. Cada tomada é um mundo, e todos dividem a mesma energia."*

Jogo 3D de terror liminar em primeira pessoa construído sobre o motor Backrooms (`original/index5.html`, Three.js r128), combinando o salão central **A Régua**, **24 mundos** (`M01`–`M24`), **20 entidades próprias** (`E01`–`E20`), **35 itens**, **68 props procedurais**, **30 variantes** (`V01`–`V30`), **3 distâncias de fio** (`D1`–`D3`), fusão de mundos via **Benjamim em T**, sistema elétrico realista (1.270 W, 10 A / 20 A, 127 V / 220 V, calor, disjuntor e apagão) e história contada em fitas VHS e bilhetes.

## Como rodar

O jogo carrega texturas e ícones locais por HTTP (não abra via `file://`).

### Windows
Dê um duplo clique em **`start.bat`** (abre `http://localhost:3000` e inicia o servidor Node).

### Manual
```bash
node server.js
```
Depois acesse `http://localhost:3000` no navegador.
Adicione `?debug=1` na URL (`http://localhost:3000/?debug=1`) para exibir o contador de FPS e usar `BJ.debug.*` no console.

## Controles

| Tecla | Ação |
| --- | --- |
| `W A S D` / Setas | Mover |
| `Shift` | Correr |
| `C` / `Ctrl` | Agachar |
| `Espaço` | Pular |
| `E` / Clique esquerdo | Interagir / Pegar / Plugar / Entrar |
| `F` | Ligar / desligar lanterna |
| `R` | Recarregar lanterna com pilha |
| `Q` | Beber água de amêndoas |
| `1`–`6` (ou `7`–`8`) | Selecionar slot da hotbar |
| `G` | Usar item selecionado (ex.: café, pão de queijo, lâmpada isca) |
| `X` | Largar item selecionado |
| `I` | Inventário, Armário (Stash) e Plugues |
| `K` | Catálogo de entidades (fichas) |
| `J` | Ordens de serviço |
| `M` | Mapa (diagrama da Régua / minimapa no mundo) |
| `N` | Fitas VHS e Bilhetes |
| `P` | Fotografar (exige Filmadora VHS) |
| `Esc` | Fechar painel / Pausar |
| `V` / `H` / `F5` / `F9` | Câmera cinemática / HUD / Save / Load da camada Junção Multiuniversal (`M01`) |

No celular, o jogo exibe joystick virtual e botões de toque (`E`, pular, lanterna, recarga, inventário, foto e usar item).

## Sistemas principais

- **A Régua (Hub)**: salão interno de uma extensão gigante com 6 portais-tomada brasileiros (Tomada 4 = `20 A`, Tomada 6 = `BENJAMIM`), Tomada-Mãe (`1.270 W`), Botão Vermelho, Quadro de Disjuntor, Café da Dona Neusa, Bancada de Upgrades, Mural de Plugues, Armário, Guichê, Quadro de Ordens e TV VHS.
- **Energia, Calor e Apagão**: passar da potência máxima da bandeira do dia derruba o disjuntor e inicia um apagão de 60 s (entidades `Apagão` entram na Régua até você rearmar as 4 alavancas no quadro).
- **10 A / 20 A e 127 V / 220 V**: mundos pesados exigem tomada 20 A (ou adaptador com mais calor). Mundos 220 V sem transformador drenam a bateria 3× mais rápido.
- **Pino Terra**: plugues de 3 pinos trazem porta de retorno verde com bússola; plugues de 2 pinos deixam o retorno oculto.
- **Benjamim em T**: conecte dois plugues na Tomada 6 para fundir dois mundos (gasto de energia e prêmio maiores).
- **24 Mundos e Camadas**: objetivos variados (`collect`, `activate`, `find`, `deliver`, `escape` e a sequência final `M24` revelada nas fitas VHS) + mini-réguas internas para camadas 2 e 3.
- **Catálogo e Foto**: use a Filmadora VHS (`P`) para fotografar as 20 entidades próprias, ganhar créditos e liberar suas fichas/fraquezas.
- **NPCs**: Dona Neusa, Porteiro de Porcelana, Velho Terra, Camelô de Adaptador, Moça do Guichê e Pilha.

## Estrutura do projeto

O repositório está dividido entre os arquivos do **Jogo** (na raiz, prontos para rodar) e a pasta **`referencias/`** (arquivos originais, galeria bruta e documento de design/prompts).

### Jogo (raiz)
```text
index.html                  Jogo completo (motor Backrooms + camada BENJAMIM)
server.js                   Servidor HTTP estático Node (sem dependências, porta 3000)
start.bat                   Atalho para iniciar o servidor e abrir o jogo no Windows
assets/img/                 147 imagens otimizadas para o jogo (máx. 640 px, ~6 MB)
assets/manifest.js          Mapa de texturas, itens, cenas e variantes
css/benjamim.css            Estilos CRT/VHS âmbar & verde
js/bj-data.js               Dados (24 mundos, 20 entidades, 35 itens, fitas, bilhetes, upgrades)
js/bj-core.js               Núcleo, eventos, save, assets, colisores, interação, loop
js/bj-items.js              35 itens, modelos 3D, hotbar, inventário e stash
js/bj-props.js              68 props procedurais
js/bj-energy.js             Energia, calor, disjuntor, apagão e HUD analógico
js/bj-entities.js           20 entidades, diretor de terror e modo foto
js/bj-worlds.js             Viagem, variantes, distâncias, fusão e objetivos
js/bj-regua.js              Salão da Régua
js/bj-npcs.js               NPCs procedurais e diálogos
js/bj-ui.js                 Menus, HUD, 13 painéis CRT e barra mobile
docs/API.md                 Contrato técnico da API window.BJ
tools/optimize-assets.ps1   Script para otimizar referencias/imagine_images → assets/img
```

### Referências (`referencias/`)
```text
referencias/benjamim_ideia_e_prompts.md  Documento completo de design, regras e prompts
referencias/BACKROOMS.html               Protótipo HTML original do Level 0
referencias/index5_base.html             Versão base index (5) antes da camada BENJAMIM
referencias/galeria.html                 Galeria visual das imagens brutas de referência
referencias/imagine_images/              147 imagens originais em alta resolução
```

## Licenças e créditos

- Entidades principais (`E01`–`E20`) e visuais gerados proceduralmente são originais do projeto **BENJAMIM**.
- Caso utilize referências opcionais da Wiki das Backrooms ou da SCP Wiki em expansões futuras, elas seguem a licença **CC BY-SA 3.0** (com créditos obrigatórios aos autores originais). A imagem antiga de *Untitled 2004* (SCP-173) **não** é utilizada.
- Obra de comunidade sem afiliação com A24 ou Kane Pixels.
