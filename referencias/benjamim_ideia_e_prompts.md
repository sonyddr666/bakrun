# Benjamim: ideia do jogo e prompts

26 de dez. de 2026 · @Sonyddr

Você vive dentro de uma extensão de tomada. Cada tomada é um mundo, e todos dividem a mesma energia.

**Nome de trabalho: BENJAMIM.** É o adaptador em T, que no jogo junta dois mundos, e também o nome do personagem. Outras opções: *127 V* ou *Queda de Tensão*.

Os prompts estão nas abas **Prompts**. Comece por H01, H02, M01, P01, E02 e T01.

## A lógica do mapa inicial

A frase da sua imagem vira a lei do universo: **a extensão não aumenta a energia, só leva a tomada até outro ponto.** Então todo mundo é a mesma sala original, levada por um fio até longe.

```text
   PAREDE  (ninguém sabe o que tem atrás)
      |
   TOMADA-MÃE  (uma só: 1.270 W)
      |
   A RÉGUA  (mapa inicial, um salão dentro da extensão)
   [1]        [2]        [3]        [4: 20 A]   [5]      [6]     (botão vermelho)
    |          |          |           |          |        |
   Nível     Lan       Rodoviária   Usina      sem      benjamim
   Amarelo   House     das 3h       Afogada    plugue   (2 mundos fundidos)
    |
    +-- outra régua dentro do mundo --> camada 2 --> camada 3 (mais quente e mais torta)
```

1. **Energia única:** a Tomada-Mãe entrega 1.270 W. Cada mundo ligado gasta uma parte. Passou do total, o disjuntor cai.
2. **Plugue é a chave do mundo:** cada plugue guarda a semente de um mapa. Você acha plugues dentro dos mundos, liga numa tomada da Régua e a porta abre.
3. **Fio longo deforma:** quanto mais metros até a Tomada-Mãe, mais torta é a cópia. É isso que explica as variantes: a mesma entidade existe em todos os mundos, cada vez mais deformada.
4. **O pino terra é a volta:** plugue de 3 pinos traz uma porta de retorno marcada. Plugue de 2 pinos não traz, e você precisa achar outra saída.
5. **10 A e 20 A:** mundo pesado tem pino grosso e só entra na tomada de 20 A. A Régua começa com uma. Um adaptador força a entrada: mais prêmio e mais calor.
6. **127 V e 220 V:** cada mundo tem uma tensão. Lanterna na tensão errada queima. Transformador resolve, e sobrecarregar uma entidade vira arma.
7. **Benjamim:** dois plugues na mesma tomada fundem os dois mundos, como rodoviária com piscina. Gasta em dobro.
8. **Extensão na extensão:** dentro de um mundo há outra régua para uma camada mais funda. Cada emenda esquenta, e com 100% de calor aquele ramo pega fogo.
9. **Botão vermelho:** desliga tudo e puxa você de volta. O que não foi guardado se perde.
10. **Apagão:** se o disjuntor cai, todas as portas abrem por 60 segundos e as entidades entram na Régua. Você corre até o quadro para rearmar.

Isso imita a eletricidade de verdade: o pino de 20 A não entra na tomada de 10 A, uma extensão de 10 A aguenta cerca de 1.270 W em 127 V, e emendar extensões esquenta.

## Como se joga

1. **Na Régua:** pegar uma ordem de serviço, escolher plugue e tomada, conferir a carga.
2. **No mundo:** explorar, cumprir o objetivo, fotografar anomalias, achar plugues e peças.
3. **Voltar:** achar a porta de terra antes de o calor estourar.
4. **Guardar e melhorar:** consertar, abrir tomadas novas, trocar cabos.
5. **Final:** descer até o Quadro de Força e descobrir o que está ligado atrás da parede.

Cada partida dura de 10 a 20 minutos.

## Sistemas e funções

| Sistema | Como funciona |
| --- | --- |
| Semente por plugue | O mesmo plugue gera o mesmo mapa em qualquer PC |
| Diretor de terror | Carga, calor e tempo decidem quando a entidade aparece |
| Catálogo | Fotografar uma entidade libera a ficha e a fraqueza dela |
| Andar de anomalia | Algo errado na sala: volte. Tudo normal: siga (como em The Exit 8) |
| Inventário | 6 espaços; você escolhe o que leva |
| Bateria | A lanterna só recarrega na Régua, e gasta da mesma energia |
| Sanidade | O CO2 do seu HUD passa a valer: alto traz alucinação, café baixa |
| Carpete molhado | O fluido vira perigo: pisar nele perto de fio dá choque |
| Som 3D | O zumbido de 60 Hz do seu HTML vira radar de entidade |
| Upgrades | Cabo grosso deforma menos, filtro aguenta um surto, DR salva de um ataque. Nunca mais energia |
| Bandeira do dia | Vem do servidor: verde normal, amarela mais entidades, vermelha menos energia e mais prêmio |
| Fitas VHS | A história aparece em fitas e bilhetes do técnico anterior |
| Celular | Joystick e toque na tela |
| Conforto | Opção para reduzir flashes e tremor de câmera |
| Co-op | 2 a 4 jogadores, por último |

## Na Hyze

- **Um app só, em Node:** Vite e Three.js no jogo, um servidor pequeno para servir os arquivos e a API, na porta 3000.
- **Save:** SQLite na pasta `data/`, que a Hyze mantém quando você atualiza o app. O plano tem backup diário. PostgreSQL só se crescer muito.
- **Arquivos pesados:** modelos e texturas na CDN da Hyze (20 GB no Pro, download sem custo), com versão no nome porque o cache dura até um dia. A CDN não abre HTML como página, então o jogo fica no app.
- **Testar antes:** se a CDN aceita textura carregada por outro endereço (CORS). A documentação que li não diz.
- **Limite:** o proxy aceita 80 pedidos por segundo por IP. Juntar texturas e modelos em poucos arquivos.
- **Memória:** minha estimativa é que 256 a 512 MB bastam. O Pro divide 4 GB entre os apps.
- **Latência:** os sites rodam em São Paulo.
- **Co-op:** WebSocket no mesmo app. A documentação só cita WebSocket de passagem, então é outro teste.

```ini
NAME=Benjamim
RUNTIME=node
BUILD=npm run build
START=node server.js
MEMORY=512
TYPE=site
PORT=3000
SUBDOMAIN=benjamim
```

## Seu HTML: o que aproveitar e o que consertar

| Hoje | No jogo |
| --- | --- |
| Labirinto com salas, sempre todo conectado | Manter, agora com semente para o mapa não mudar |
| Começo sem paredes, um salão de 60 x 60 m | Vira a Régua |
| Porta escura só avisa, sem função | Vira a porta-tomada |
| Só teclado e mouse; a trava de mouse que ele usa não funciona no Chrome do Android nem no Safari do iPhone | Joystick e toque |
| Uma malha por parede, 576 lâmpadas com material próprio e 15 luzes reais | Desenho em lote (InstancedMesh) e menos luzes |
| Luz pisca sorteada a cada quadro, como estrobo | Suavizar e dar opção de desligar |
| “Reconstruir” não libera a memória antiga | Descartar geometrias e materiais |
| Three.js r128 com a pasta `examples/js`, que saiu nas versões novas | Migrar para módulos |
| Painel Aura Engine | Manter escondido para testar visual |
| Sem objetivo, entidades, inventário ou save | É o que este documento traz |

## Ordem para construir, quando você quiser

1. Régua, uma tomada, Nível Amarelo, porta de volta, save e toque na tela.
2. Energia, disjuntor, apagão e duas entidades.
3. Cinco mundos, benjamim e catálogo.
4. Camadas de extensão e bandeira do dia.
5. Todos os mundos e co-op.

## Licenças

- **SCP:** CC BY-SA 3.0. Para usar uma SCP, credite o autor e o link, e o que for adaptado dela sai sob a mesma licença (outras pessoas podem copiar e até vender).
- **Fora da licença:** a imagem antiga da SCP-173 (a escultura *Untitled 2004*, de Izumi Kato). Não use. Outras imagens têm licença própria.
- **Wiki das Backrooms:** também CC BY-SA 3.0, com licença separada para imagens.
- **Foto do quarto amarelo:** quem tem o direito liberou o uso, com ressalva sobre o desenho do papel de parede. Gere sua própria textura.
- **Filme da A24 e vídeos do Kane Pixels:** as imagens e personagens deles são deles. Em julho de 2026 a A24 declarou que não é dona do papel de parede amarelo nem das obras da comunidade.
- **Suas referências da Disney:** ficam só como inspiração. Os prompts usam a tomada brasileira e visual próprio.

Minha sugestão: entidades próprias no jogo base, e as SCP num pacote separado com tela de créditos. Antes de vender, confirme isso com alguém da área.

## Fontes

Consultadas em 26/12/2026: [documentação da Hyze](https://docs.hyzecloud.app/), [preços da Hyze](https://hyzecloud.com/pt-br/pricing), [licença do SCP Wiki](https://scp-wiki.wikidot.com/licensing-guide), [licença da wiki das Backrooms](https://backrooms-wiki.wikidot.com/licensing-guide), [caso A24 no Kotaku](https://kotaku.com/backrooms-director-kane-parsons-a24-copyright-strike-wallpaper-2000717053), [extensão elétrica](https://engehall.com.br/extensao-eletrica/), [tomadas de 10 A e 20 A](https://gwh.com.br/tomada-10a-ou-20a/), [trava de mouse por navegador](https://caniuse.com/pointerlock), [The Exit 8](https://en.wikipedia.org/wiki/The_Exit_8). A foto original está descrita na página dela no Wikimedia Commons.

# Mundos, personagens e entidades

São 24 mundos e 20 entidades próprias, e as variantes saem de combinação, sem desenhar uma por uma.

## Como sair milhares de variantes

**Variante = mundo + distância do fio + modificador.** Só com os 24 mundos, 3 distâncias e 30 modificadores já são 2.160. Com o benjamim, que funde dois mundos, chegam a 27 mil.

| Distância | O que muda |
| --- | --- |
| Perto (0 a 10 m) | Cópia quase fiel da sala original |
| Médio (10 a 50 m) | Geometria torta, cores erradas, objetos repetidos |
| Longe (mais de 50 m) | Regras quebradas, teto vira chão, entidades maiores |

## Os 24 mundos

| Nº | Mundo | Regra | Quem mora | Tomada |
| --- | --- | --- | --- | --- |
| M01 | Nível Amarelo | Seu HTML; ensina a lanterna e a volta | Zumbido, Leiturista | 10 A |
| M02 | Porão dos Cabos | Cabo no chão liga e desliga | Gambiarra | 10 A |
| M03 | Lan House Infinita | Um único PC ligado tem a saída | Estagiário | 10 A |
| M04 | Galeria Fechada | Portas de aço sobem sozinhas | Manequins | 10 A |
| M05 | Piscinas de Azulejo | Silêncio; a água conduz | Curto | 10 A |
| M06 | Estacionamento sem Fim | Siga o alarme do seu carro | Sombra de 2 Pinos | 10 A |
| M07 | Repartição Pública | Pegue senha e não fure a fila | A Fila | 10 A |
| M08 | Escola à Noite | O sinal muda as salas de lugar | Síndico | 10 A |
| M09 | Hospital Desligado | Só o gerador mantém as luzes | Faxineira | 20 A |
| M10 | Mercado Depois das 22h | Reponha e saia antes do turno | Manequins, Plantão | 20 A |
| M11 | Condomínio | Uma porta de cada andar está errada | Síndico | 10 A |
| M12 | Rodoviária das 3h | Embarque só no ônibus certo | Leiturista | 10 A |
| M13 | Usina Afogada | Suba antes da água | O Curto | 20 A |
| M14 | Subestação | Não encoste nas grades | Relógio de Luz | 20 A |
| M15 | Feira Abandonada | O cheiro atrai; apague o fogo | Enxame de Filamento | 10 A |
| M16 | Videolocadora | Rebobine a fita certa | TV de Tubo | 10 A |
| M17 | Parquinho de Shopping | Escorregadores levam a camadas | Enxame, Manequins | 10 A |
| M18 | Central Telefônica | Atenda só o telefone certo | Rádio | 10 A |
| M19 | Fábrica de Lâmpadas | Vidro no chão faz barulho | Enxame de Filamento | 10 A |
| M20 | Dentro do Cabo | Corra entre os pulsos de energia | O Curto | 10 A |
| M21 | Dentro da TV | O chiado esconde passagens | Monitor | 10 A |
| M22 | Cidade dos Postes | Ande pelos fios | Preguiça de Fio | 20 A |
| M23 | Festa Junina Vazia | A fogueira é o único abrigo | A Fila | 10 A |
| M24 | Quadro de Força | Final: rearmar na ordem certa | Apagão | 20 A |

## Personagens

- **Benjamim:** técnico novato, o jogador.
- **Dona Neusa:** zeladora, cuida do café e conhece as regras.
- **Porteiro de Porcelana:** um isolador de poste vivo que guarda a Régua.
- **Velho Terra:** amarrado a um fio verde e amarelo; ensina a voltar.
- **Pilha:** ajudante pequeno que vai acabando.
- **Camelô de Adaptador:** troca peças por fotos de anomalias.
- **Moça do Guichê:** guarda o mapa e os registros.
- **Técnico Anterior:** só aparece em fitas e bilhetes, até o final.

## Entidades próprias

| Nº | Entidade | Regra | Defesa | Longe vira |
| --- | --- | --- | --- | --- |
| E01 | Leiturista | Lê o seu consumo; se terminar, corta sua energia | Apagar a lanterna | Lê o de vários mundos ao mesmo tempo |
| E02 | Gambiarra | Emaranhado de cabos que rouba plugues | Desplugar o que estiver ligado | Teia que fecha corredores |
| E03 | Zumbido | Invisível; o som de 60 Hz sobe quando chega | Parar e ouvir | Imita a sua própria voz |
| E04 | Cara de Tomada | Finge ser porta | Não plugar no que olha para você | Parede inteira de caras |
| E05 | Enxame de Filamento | Vai para a luz | Jogar uma lâmpada longe | Forma um corpo humano |
| E06 | Faxineira do Carpete | Limpa tudo que está no molhado | Ficar no seco | Alaga o andar |
| E07 | Monitor | Criança com cabeça de TV mostra suas costas | Virar para trás | Mostra você segundos no futuro |
| E08 | Estagiário | Repete a mesma frase e copia vozes | Fazer uma pergunta | Usa o rosto de um conhecido |
| E09 | Sombra de 2 Pinos | Aparece quando você está sem terra | Achar aterramento | Toma o seu lugar |
| E10 | O Curto | Bola de raio que anda no teto | Atrair para a água | Divide em várias |
| E11 | A Fila | Gente sem rosto esperando | Entrar no fim e esperar | A fila atravessa mundos |
| E12 | Síndico | Cobra o que está escrito nas placas | Obedecer as placas | As regras mudam sozinhas |
| E13 | Manequins de Vitrine | Andam quando ninguém olha | Manter à vista | Se vestem como você |
| E14 | Relógio de Luz | O disco gira mais rápido perto do perigo | Fugir quando dispara | Vira um gigante que caminha |
| E15 | Preguiça de Fio | Desce do teto soltando cabos | Não correr | Um bando no escuro |
| E16 | TV de Tubo | Reprisa sua última morte | Tirar da tomada | Reprisa a morte que ainda não houve |
| E17 | Rádio | Chama com pedidos falsos | Só responder com o código | Manda ordens de serviço falsas |
| E18 | Plantão | Vigia noturno com cabeça de lanterna | Não ser iluminado | Vários fachos cruzados |
| E19 | Fusível Queimado | Corre para dentro de você e explode | Vidro e distância | Nunca para de queimar |
| E20 | Apagão | Chefe: escuridão que avança no disjuntor caído | Rearmar o quadro | Engole a Régua |

## Pacote de arquivo SCP (opcional)

Procure pelo número no SCP Wiki; o autor aparece na página e precisa entrar nos créditos. Desenhe o visual do zero, principalmente o da 173.

| SCP | Ideia no jogo |
| --- | --- |
| 173 | Só anda quando você não olha; estátua nova, sua |
| 096 | Não olhe o rosto, nem em foto |
| 106 | Atravessa paredes e puxa para um mundo de bolso |
| 049 | Médico que acredita estar curando |
| 682 | Perseguidor que não morre e se adapta |
| 939 | Imita vozes no escuro |
| 087 | Escadaria sem fim como camada de extensão |
| 3008 | Loja de móveis infinita, parente do M10 |
| 914 | Máquina da Régua que refina itens |
| 999 | Ajudante amigável que acalma |
| 131 | Dois olhinhos que seguem e vigiam para você |
| 055 | Algo que você esquece assim que vê |

A wiki também organiza histórias em [cânones](https://scp-wiki.wikidot.com/canon-hub), que são universos diferentes com as mesmas peças. É o mesmo truque dos modificadores acima.

# Prompts: hub e mundos

Gere o H01 primeiro e anexe a imagem nos outros pedindo “mesmo estilo visual”. Os prompts estão em português; para modelo rodando no seu PC, a versão em inglês tende a sair melhor.

## A Régua (mapa inicial)

### H01 · Salão da Régua, visão geral

```text
Interior de uma extensão de tomada gigante vista por dentro, como um salão de estação: nave comprida com teto curvo de plástico marfim moldado, na parede direita seis portais enormes em forma de tomada brasileira (rebaixo hexagonal com três furos redondos em linha, o do meio um pouco abaixo), piso de placa de circuito verde com trilhas de cobre, bancos de porcelana, um botão basculante vermelho gigante ao fundo. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### H02 · Porta-tomada desligada

```text
Portal de cinco metros em forma de tomada brasileira de três furos redondos dentro de um rebaixo hexagonal, plástico marfim amarelado e riscado, os três furos escuros como túneis, letreiro de LEDs apagado acima, lâmpada piloto apagada ao lado, poeira no chão de placa de circuito. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### H03 · Porta-tomada ligada

```text
Portal em forma de tomada brasileira de três furos aberto como um arco, um plugue colossal de três pinos de latão recém-encaixado, luz amarela de escritório vazando de dentro, faíscas pequenas azuis nos contatos, letreiro de LEDs aceso com padrão abstrato. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### H04 · A Tomada-Mãe

```text
Uma tomada de parede colossal e antiga no fim de um salão, espelho de plástico rachado e amarelado, parede escura de reboco atrás, um único cabo preto grosso como tronco de árvore saindo dela em direção à câmera, leve brilho e zumbido visual nas frestas, pessoa minúscula de costas para escala. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### H05 · Botão vermelho

```text
Interruptor basculante vermelho gigante com lâmpada neon interna, montado num pedestal de plástico marfim, degraus gastos na frente, iluminação vermelha suave ao redor, cabos grossos presos no chão. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### H06 · Quadro de disjuntor

```text
Parede com um quadro de disjuntores enorme e antigo, chaves do tamanho de portas, medidores de ponteiro, fusíveis de porcelana, fios de cobre trançados, uma alavanca principal com marcas de queimado. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### H07 · Café da Dona Neusa

```text
Pequeno balcão de café improvisado dentro de um salão de plástico marfim gigante, garrafa térmica, copos de vidro, toalha xadrez, rádio velho, lampadário amarelo quente, único lugar aconchegante do ambiente. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### H08 · Bancada de upgrades

```text
Oficina de eletricista dentro de uma extensão gigante: bancada de madeira gasta, ferro de solda, rolos de cabo grosso, gavetas de peças, painel de ferramentas na parede, luminária articulada. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### H09 · Mural de plugues

```text
Parede de ganchos como um claviculario de hotel, dezenas de plugues grandes pendurados, cada um com cor, cabo e desgaste diferentes, alguns ganchos vazios, etiquetas de papel em branco. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### H10 · A casa vista pelas frestas

```text
Mezanino dentro de uma extensão de tomada, olhando por frestas de ventilação para fora: uma sala de casa brasileira gigante à noite, fios de tapete como floresta, pés de um sofá como torres, luz azul de uma TV distante. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### H11 · Teto da Régua

```text
Vista de baixo para cima de um teto curvo de plástico marfim com nervuras, lâmpadas fluorescentes em fileiras, algumas piscando, feixes de cabos coloridos presos com abraçadeiras, sombras profundas. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### H12 · Sinalização das portas

```text
Letreiro de matriz de LEDs âmbar sobre um portal de plástico marfim, pontos acesos formando um ícone de onda, duas lâmpadas piloto redondas dos lados, parafuso gigante de latão acima. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### H13 · Régua no apagão

```text
Salão dentro de uma extensão de tomada totalmente às escuras, só luz vermelha de emergência, todos os portais em forma de tomada abertos, silhuetas compridas atravessando, feixe de lanterna tremendo em primeiro plano. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### H14 · Régua superaquecendo

```text
Parede de plástico marfim amolecendo e escurecendo em volta de um portal-tomada, brilho laranja de dentro, fumaça fina, gotas de plástico escorrendo, cabos deformados. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### H15 · Benjamim gigante

```text
Um adaptador em T colossal encaixado num portal-tomada, dois plugues de mundos diferentes nele, as duas paisagens se misturando na abertura: rodoviária à noite e piscina de azulejo, faíscas na emenda. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### H16 · Mapa da Régua

```text
Maquete isométrica em corte de uma extensão de tomada por dentro: salão central, seis portais-tomada numa lateral, café, oficina, quadro de disjuntor, botão vermelho numa ponta, cabo grosso indo até a parede. Ilustração de mapa de jogo, 3D semi-realista, fundo escuro, 16:9, sem texto legível, sem logotipos.
```

### H17 · Tela de título

```text
Sala de uma casa brasileira à noite vista do nível do chão: uma extensão branca de seis tomadas sobre o tapete, cheia de carregadores, um único plugue brilhando em amarelo, resto na penumbra azul, profundidade de campo curta. Fotografia cinematográfica, grão de fita VHS, 16:9, espaço livre no alto para o título, sem texto, sem logotipos.
```

## Os 24 mundos

### M01 · Nível Amarelo

```text
Escritório vazio infinito com papel de parede amarelo-mostarda de listras finas, carpete úmido com manchas, forro de placas brancas com luminárias fluorescentes, vãos de porta sem porta repetindo até sumir na névoa. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M02 · Porão dos Cabos

```text
Porão baixo de concreto com eletrodutos, bandejas lotadas de cabos pretos e coloridos, alguns soltando faíscas no chão molhado, lâmpadas em grade de proteção, túneis que se bifurcam. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M03 · Lan House Infinita

```text
Lan house brasileira de 2003 que não acaba: fileiras de computadores com monitor de tubo, cadeiras de plástico, cortinas fechadas, luz azul de telas paradas, um único monitor ligado ao fundo. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M04 · Galeria Fechada

```text
Galeria comercial de bairro dos anos 90 depois do expediente, portas de aço de enrolar, piso de granilite, vitrines apagadas com manequins, escada rolante parada, claraboia suja. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M05 · Piscinas de Azulejo

```text
Complexo interno de piscinas rasas em azulejo branco e azul claro, arcos arredondados, água parada e transparente, colunas, luz difusa sem fonte visível, silêncio. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M06 · Estacionamento sem Fim

```text
Estacionamento subterrâneo de shopping com pilares pintados, vagas vazias, um único carro popular antigo com pisca-alerta aceso ao longe, rampas que descem repetidas, lâmpadas verdes. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M07 · Repartição Pública

```text
Repartição pública interminável: guichês de vidro, cadeiras de espera presas em fileiras, painel de senha apagado, arquivos de aço até o teto, ventiladores parados, carimbos sobre mesas. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M08 · Escola à Noite

```text
Corredor de escola pública brasileira à noite, piso vermelho encerado, portas azuis, bebedouro, mural de cartolina, um sino elétrico vermelho na parede, janelas pretas. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M09 · Hospital Desligado

```text
Corredor de hospital antigo sem energia, só lâmpadas de emergência do gerador, macas encostadas, cortinas verdes, piso reflexivo, um monitor cardíaco ligado sozinho. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M10 · Mercado Depois das 22h

```text
Supermercado gigante fechado, gôndolas altas até sumir no escuro, produtos sem marca, carrinho tombado, freezers zumbindo com luz fria, chão de porcelanato. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M11 · Condomínio

```text
Corredor de prédio residencial com dezenas de portas de madeira iguais, capachos iguais, interruptor de minuteria, elevador com porta pantográfica, uma única porta entreaberta com luz. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M12 · Rodoviária das 3h

```text
Rodoviária vazia de madrugada, plataformas numeradas, bancos de plástico, lanchonete com estufa acesa, um ônibus parado com interior iluminado e sem motorista, névoa. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M13 · Usina Afogada

```text
Interior de usina hidrelétrica abandonada, turbinas enormes, passarelas metálicas, água subindo, infiltrações caindo de cima, luzes sódio alaranjadas, escala colossal. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M14 · Subestação

```text
Floresta de transformadores e isoladores de porcelana numa subestação à noite, grades de arame, brita no chão, arcos elétricos azuis entre os cabos, céu sem estrelas. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M15 · Feira Abandonada

```text
Rua de feira livre vazia à noite, barracas com lonas listradas, caixotes com frutas, balança de gancho, lâmpadas penduradas num fio único, um tacho de óleo ainda fumegando. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M16 · Videolocadora

```text
Videolocadora dos anos 90 sem fim, estantes de fitas VHS com capas em branco, carpete roxo com padrão geométrico, balcão com TV de tubo, cortina de contas. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M17 · Parquinho de Shopping

```text
Brinquedoteca gigante de shopping com tubos de plástico coloridos desbotados, piscina de bolinhas funda e escura, escorregadores que entram em buracos, meia luz. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M18 · Central Telefônica

```text
Central telefônica antiga com painéis de conexão e milhares de fios em jacks, telefones de disco em mesas, um telefone tocando com o gancho tremendo, luz amarela fraca. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M19 · Fábrica de Lâmpadas

```text
Linha de montagem abandonada de lâmpadas, esteiras com bulbos de vidro, pilhas de cacos, fornos apagados, um bulbo gigante aceso no centro como sol. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M20 · Dentro do Cabo

```text
Túnel circular formado por fios de cobre trançados gigantes dentro de um cabo elétrico, capa isolante preta nas frestas, anel de energia branca vindo pelo túnel. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M21 · Dentro da TV

```text
Mundo feito de chiado de televisão em preto e branco, chão de linhas de varredura, móveis de sala parcialmente formados por estática, uma porta sólida e colorida no meio. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M22 · Cidade dos Postes

```text
Cidade noturna feita só de postes de concreto e emaranhados de fios sem fim, passarelas de cabos entre eles, transformadores, pares de tênis pendurados, chão invisível lá embaixo na névoa. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M23 · Festa Junina Vazia

```text
Pátio de festa junina sem ninguém, bandeirinhas coloridas, barracas de madeira, fogueira alta ainda acesa, balões de papel, escuridão total além da cerca. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

### M24 · Quadro de Força (final)

```text
Catedral de disjuntores: sala vertical colossal com milhares de chaves, barramentos de cobre como colunas, um cabo principal pulsando no centro, uma única plataforma minúscula para o jogador. Arte de jogo de terror liminar em primeira pessoa, 3D semi-realista, grão de fita VHS, 16:9, sem texto legível, sem logotipos.
```

## Modificadores de variante

Cole um no fim de qualquer prompt M01 a M24.

```text
V01 Variante: alagado até o joelho, água parada refletindo as luzes.
V02 Variante: tudo de papelão e fita adesiva, como um cenário de maquete.
V03 Variante: anos 1970, madeira escura, equipamentos analógicos.
V04 Variante: teto e chão trocados, móveis presos no alto.
V05 Variante: gráficos de PlayStation 1, poucos polígonos e textura tremida.
V06 Variante: cabos pretos crescendo como raízes por todo lado.
V07 Variante: coberto de neve fina, sem janelas, frio azulado.
V08 Variante: decorado de Natal com pisca-pisca, ninguém presente.
V09 Variante: decorado de Copa do Mundo, verde e amarelo desbotado.
V10 Variante: tudo em escala de boneca, o jogador é grande demais.
V11 Variante: tudo gigante, o jogador do tamanho de uma formiga.
V12 Variante: queimado, paredes carbonizadas e brasas.
V13 Variante: tomado por musgo e plantas sob luz de lâmpada.
V14 Variante: invadido por areia até metade das portas.
V15 Variante: monocromático vermelho de emergência.
V16 Variante: monocromático azul de tela sem sinal.
V17 Variante: espelhado, tudo duplicado num eixo central.
V18 Variante: repetido em loop, o mesmo objeto aparece cem vezes.
V19 Variante: recém-inaugurado, limpo demais e claro demais.
V20 Variante: abandonado há cem anos, poeira e desabamento.
V21 Variante: estilo massinha de modelar.
V22 Variante: estilo desenho técnico, linhas brancas sobre fundo azul.
V23 Variante: paredes de plástico bolha e isopor.
V24 Variante: gravidade torta, água e objetos flutuando.
V25 Variante: só iluminado por velas.
V26 Variante: paredes forradas de fotos 3x4 sem rosto.
V27 Variante: inteiro em azulejo de banheiro.
V28 Variante: céu pintado no teto, nuvens falsas.
V29 Variante: neblina densa, só três metros de visão.
V30 Variante: com peças de outro mundo atravessando as paredes.
```

## Distância do fio

```text
D1 Perto: quase igual à versão original, um único detalhe errado e sutil.
D2 Médio: paredes tortas, cores trocadas, portas e móveis repetidos fora do lugar.
D3 Longe: arquitetura impossível, escadas para lugar nenhum, chão dobrando para o teto, escala errada.
```

# Prompts: personagens e entidades

Para virar 3D depois, gere o personagem, anexe a imagem e rode o prompt S01. Recorte as três vistas antes de mandar para o gerador 3D, porque ele entende melhor uma vista por arquivo.

## Folha para 3D

### S01 · Três vistas (anexe a imagem)

```text
Mesmo personagem da imagem anexada, sem mudar roupa nem proporções: folha com três vistas de corpo inteiro (frente, lado e costas), pose A com braços afastados do corpo, mesma escala e mesma altura, fundo branco liso, luz uniforme sem sombras, sem texto.
```

## Personagens

### P01 · Benjamim, o jogador

```text
Jovem técnico eletricista brasileiro de uns vinte anos, macacão azul-petróleo gasto, cinto de ferramentas, luvas isolantes amarelas, lanterna presa na cabeça, mochila com um rolo de fio verde e amarelo, expressão cansada e curiosa. Personagem original de jogo, 3D semi-realista, corpo inteiro, fundo cinza-claro liso, luz de estúdio, sem texto, sem logotipos.
```

### P02 · Mãos em primeira pessoa

```text
Visão em primeira pessoa das duas mãos de um eletricista com luvas isolantes amarelas sujas, a direita segurando uma lanterna metálica antiga, a esquerda um plugue grande de três pinos com cabo, fundo de corredor amarelo desfocado. Arte de jogo 3D semi-realista, 16:9, sem texto, sem logotipos.
```

### P03 · Dona Neusa

```text
Zeladora brasileira de uns sessenta anos, baixa e forte, lenço no cabelo, avental florido, chinelo, um molho enorme de chaves na cintura e um bule de café esmaltado na mão, olhar de quem já viu de tudo. Personagem original de jogo, 3D semi-realista, corpo inteiro, fundo cinza-claro liso, luz de estúdio, sem texto, sem logotipos.
```

### P04 · Porteiro de Porcelana

```text
Guardião alto e magro cuja cabeça é um isolador de poste de porcelana marrom em discos empilhados, dois parafusos de latão como olhos, casaco comprido de lona cinza, cajado que é uma vara de manobra com gancho, postura calma e solene. Personagem original de jogo, 3D semi-realista, corpo inteiro, fundo cinza-claro liso, luz de estúdio, sem texto, sem logotipos.
```

### P05 · Velho Terra

```text
Homem muito velho sentado num banquinho, barba branca até o chão, pés descalços, um fio grosso verde e amarelo amarrado na cintura que entra no piso, roupas cor de barro, sorriso tranquilo. Personagem original de jogo, 3D semi-realista, corpo inteiro, fundo cinza-claro liso, luz de estúdio, sem texto, sem logotipos.
```

### P06 · Pilha

```text
Pequena criatura ajudante do tamanho de um gato, corpo de pilha grande com braços e pernas de arame, um olho redondo de LED, uma barra de carga brilhando no peito pela metade, jeito animado e frágil. Personagem original de jogo, 3D semi-realista, corpo inteiro, fundo cinza-claro liso, luz de estúdio, sem texto, sem logotipos.
```

### P07 · Camelô de Adaptador

```text
Vendedor ambulante de meia idade com um casaco cheio de bolsos por dentro, cheios de adaptadores, benjamins e pilhas, banquinha dobrável de camelô, boné sem marca, sorriso esperto. Personagem original de jogo, 3D semi-realista, corpo inteiro, fundo cinza-claro liso, luz de estúdio, sem texto, sem logotipos.
```

### P08 · Moça do Guichê

```text
Atendente atrás de um guichê de vidro antigo, óculos com corrente, cabelo preso com um lápis, carimbo em uma mão, pilhas de fichas de papel em volta, luminária verde de banco. Personagem original de jogo, 3D semi-realista, corpo inteiro, fundo cinza-claro liso, luz de estúdio, sem texto, sem logotipos.
```

### P09 · Técnico Anterior

```text
Silhueta de um técnico desaparecido dos anos 90, camisa xadrez, capacete velho, filmadora VHS no ombro, metade do corpo se desfazendo em chiado de televisão. Personagem original de jogo, 3D semi-realista, corpo inteiro, fundo cinza-claro liso, luz de estúdio, sem texto, sem logotipos.
```

### P10 · Cores para co-op

```text
Quatro técnicos eletricistas lado a lado com o mesmo modelo de macacão e equipamento, cada um numa cor (azul, vermelho, verde, amarelo) e com um capacete diferente, pose neutra. Personagens originais de jogo, 3D semi-realista, corpo inteiro, fundo cinza-claro liso, luz de estúdio, sem texto, sem logotipos.
```

## Entidades

### E01 · Leiturista

```text
Figura muito alta e curvada com uniforme cinza de medição de luz sem marca, prancheta de metal enferrujada, no lugar do rosto um mostrador redondo com ponteiros girando, dedos longos, parado no fim de um corredor amarelo. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

### E02 · Gambiarra

```text
Criatura feita de emaranhado de fios, extensões velhas e fita isolante preta, anda em quatro patas de cabo, vários plugues pendurados como garras, faíscas nas emendas. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

### E03 · Zumbido

```text
Presença quase invisível num corredor, só percebida por uma distorção no ar em formato humano, papel de parede ondulando como onda sonora, lâmpadas vibrando ao redor. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

### E04 · Cara de Tomada

```text
Humanoide achatado que sai da parede, rosto formado por um espelho de tomada com três furos como olhos e boca, corpo coberto pelo mesmo papel de parede, meio camuflado. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

### E05 · Enxame de Filamento

```text
Enxame de centenas de pequenas luzes como filamentos incandescentes voando e formando o contorno de uma pessoa, fragmentos de vidro finos, brilho quente no escuro. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

### E06 · Faxineira do Carpete

```text
Silhueta curvada com avental de plástico comprido que se funde ao carpete molhado, empurra um esfregão enorme de fios, o rosto escondido pelo cabelo, rastro de água escura. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

### E07 · Monitor

```text
Criança parada de pijama com uma televisão de tubo pequena no lugar da cabeça, a tela mostrando a imagem de costas de quem olha, corredor vazio atrás. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

### E08 · Estagiário

```text
Jovem de camisa social e crachá em branco, sorriso grande demais e parado, olhos que não piscam, segurando um copinho de café, meio passo para dentro de uma porta. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

### E09 · Sombra de 2 Pinos

```text
Sombra humana que se levanta do chão sem dono, preta e lisa, com dois pontos metálicos como olhos, imita a pose de quem segura uma lanterna. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

### E10 · O Curto

```text
Esfera de raio azul e branco do tamanho de uma pessoa rolando pelo teto, arcos elétricos tocando paredes e lâmpadas, marcas de queimado por onde passou. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

### E11 · A Fila

```text
Longa fila de pessoas iguais sem rosto com roupas comuns, cada uma segurando uma senha de papel, todas viradas para a mesma porta, a última começando a virar a cabeça. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

### E12 · Síndico

```text
Homem grande de regata e bermuda com uma prancheta de avisos colada no peito, cabeça coberta por bilhetes de papel presos com fita, um apito na mão, ocupa o corredor inteiro. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

### E13 · Manequins de Vitrine

```text
Três manequins de loja antigos sem rosto, pintura descascada, roupas dos anos 90, congelados no meio de um passo na direção da câmera. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

### E14 · Relógio de Luz

```text
Criatura sobre pernas finas de poste cujo tronco é um medidor de energia antigo de vidro, com um disco metálico girando rápido dentro, lacres pendurados, luz âmbar pulsando. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

### E15 · Preguiça de Fio

```text
Animal de braços muito longos pendurado no teto pelos cabos, pêlo feito de fios finos desencapados, olhos pequenos brilhando, descendo devagar. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

### E16 · TV de Tubo

```text
Televisão de tubo antiga no meio de um corredor sobre um rack de madeira, tela mostrando uma gravação granulada daquele mesmo corredor, o cabo se arrastando como cauda. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

### E17 · Rádio

```text
Rádio portátil antigo no chão com a antena esticada, sombra na parede muito maior com formato de pessoa gritando ao microfone, luz do mostrador verde. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

### E18 · Plantão

```text
Vigia noturno corpulento com casaco escuro e uma lanterna grande e acesa no lugar da cabeça, facho forte cortando a névoa de um supermercado escuro. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

### E19 · Fusível Queimado

```text
Criatura baixa e rápida com corpo de fusível de vidro enorme rachado, filamento incandescente dentro, pernas de arame, fumaça preta saindo das tampas de metal. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

### E20 · Apagão (chefe)

```text
Massa gigantesca de escuridão preenchendo um salão de plástico marfim, contorno de centenas de mãos e cabos dentro, as luzes apagando em sequência na frente dela, um técnico minúsculo com lanterna. Criatura original de jogo de terror, 3D semi-realista, luz fluorescente fraca, névoa, grão VHS, 16:9, sem sangue, sem texto.
```

## Variantes de entidade

Cole uma linha no fim de qualquer prompt E01 a E20.

```text
X01 Variante do mundo aquático: encharcada, pingando, algas nos cabos.
X02 Variante de papelão: a mesma criatura montada com papelão e fita.
X03 Variante 1970: materiais de baquelite, madeira e tecido grosso.
X04 Variante gráficos de PlayStation 1: poucos polígonos, textura tremida.
X05 Variante junina: chapéu de palha, retalhos coloridos, restos de fogueira.
X06 Variante hospitalar: gaze, tubos, luz verde.
X07 Variante queimada: carvão, brasas nas rachaduras.
X08 Variante de porcelana: louça branca trincada.
X09 Variante de chiado: metade do corpo em estática de televisão.
X10 Variante gigante: cinco metros, precisa se curvar para caber.
X11 Variante mínima: do tamanho de um dedo, várias juntas.
X12 Variante fundida: metade desta criatura, metade um móvel do mundo.
```

# Prompts: objetos, texturas e interface

Objetos saem em fundo liso para recortar ou virar 3D. Texturas saem para repetir sem emenda no seu Three.js.

## Objetos e itens

### O01 · Lanterna

```plain
Lanterna metálica antiga de mão, lente grande, fita isolante enrolada no cabo, amassados. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O02 · Lanterna de cabeça

```text
Lanterna de cabeça com elástico gasto, caixa de pilhas traseira, lente riscada. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O03 · Multímetro

```text
Multímetro amarelo antigo com visor de números verdes em branco, seletor redondo, duas pontas de prova enroladas. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O04 · Chave de teste

```text
Chave de fenda de teste com cabo transparente e luzinha neon laranja acesa dentro, clipe de bolso. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O05 · Alicate

```text
Alicate universal de eletricista com cabos isolados vermelhos descascados. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O06 · Fita isolante

```text
Rolo de fita isolante preta pela metade com a ponta solta. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O07 · Luvas isolantes

```text
Par de luvas de borracha isolante amarelas sujas, uma sobre a outra. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O08 · Botas

```text
Par de botas de segurança marrons com sola grossa de borracha e barro seco. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O09 · Plugue comum

```text
Plugue brasileiro grande de três pinos redondos em linha, o do meio um pouco abaixo, corpo de plástico branco amarelado, pedaço de cabo cortado. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O10 · Plugue raro

```text
Plugue de três pinos de latão dourado, corpo de baquelite preta com veios luminosos âmbar, cabo trançado vermelho. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O11 · Plugue lendário

```text
Plugue de porcelana branca trincada com pinos de cobre, faíscas azuis presas em volta, cabo que termina em raiz. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O12 · Plugue de 2 pinos

```text
Plugue velho de dois pinos chatos, sem o terceiro, plástico rachado remendado com fita, ar de perigo. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O13 · Plugue de 20 A

```text
Plugue robusto de três pinos grossos, corpo vermelho escuro de borracha, parafusos aparentes. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O14 · Benjamim em T

```text
Adaptador em T antigo de plástico marfim com três saídas, marcas de calor, uma faísca pequena. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O15 · Adaptador 10 A para 20 A

```text
Adaptador improvisado, peça curta com pinos grossos de um lado e furos do outro, fita isolante em volta. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O16 · Transformador

```text
Transformador portátil pesado em caixa metálica cinza com alça, chave seletora, grelha de ventilação. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O17 · Fusível de rolha

```text
Fusível antigo de porcelana branca com janela de vidro e filamento intacto. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O18 · Disjuntor

```text
Disjuntor preto de alavanca solto, terminais de cobre, leve fuligem. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O19 · DR (salva-vidas)

```text
Dispositivo elétrico de proteção com alavanca azul e botão de teste, brilho verde suave como amuleto. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O20 · Rolo de cabo grosso

```text
Rolo de cabo elétrico grosso preto amarrado com arame, pontas de cobre expostas. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O21 · Pilhas

```text
Punhado de pilhas grandes sem marca, algumas oxidadas nas pontas. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O22 · Lâmpada isca

```text
Lâmpada incandescente antiga acesa sem bocal, filamento brilhante, usada como isca para jogar. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O23 · Filmadora VHS

```text
Filmadora VHS de ombro dos anos 90, lente grande, luz vermelha de gravação acesa. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O24 · Fita VHS

```text
Fita VHS preta com etiqueta de papel em branco, poeira e arranhões. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O25 · Walkie-talkie

```text
Walkie-talkie amarelo gasto com antena curta e luz verde. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O26 · Medidor de CO2

```text
Aparelho portátil de medir ar com visor laranja em branco e grelha, alça de pulso. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O27 · Detector de zumbido

```text
Detector artesanal: caixa de madeira pequena com antena de arame, alto-falante e ponteiro analógico. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O28 · Café (sanidade)

```text
Garrafa térmica florida e um copo americano com café fumegando. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O29 · Pão de queijo (fôlego)

```text
Três pães de queijo dourados num saquinho de papel amassado. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O30 · Ordem de serviço

```text
Prancheta com formulário de papel carbono, carimbos borrados ilegíveis, caneta presa por barbante. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto legível, sem marcas.
```

### O31 · Crachá

```text
Crachá plástico antigo com foto 3x4 desfocada e cordão azul. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O32 · Mapa de papel

```text
Planta elétrica desenhada à mão em papel dobrado, linhas e símbolos, manchas de café. Objeto único de jogo, vista de cima, centralizado, fundo cinza-claro liso, 1:1, sem texto legível.
```

### O33 · Senha de fila

```text
Senha de papel pequena rasgada de um rolo vermelho de fila. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O34 · Chave mestra

```text
Molho de chaves antigas enorme num aro de arame com uma chave de latão maior. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O35 · Armário de esconderijo

```text
Armário de aço cinza de vestiário com frestas de ventilação, porta entreaberta, grande o bastante para uma pessoa. Objeto único de jogo, vista 3/4, centralizado, fundo cinza-claro liso, sombra suave, 1:1, sem texto, sem marcas.
```

### O36 · Conjunto de móveis do Nível Amarelo

```text
Folha com seis móveis de escritório dos anos 90 em fundo liso: mesa, cadeira giratória, arquivo de aço, bebedouro de galão, ventilador, vaso com planta morta, todos na mesma escala. Objetos de jogo 3D semi-realista, sem texto, sem marcas.
```

## Texturas sem emenda

### T01 · Papel de parede amarelo

```text
Papel de parede amarelo-mostarda velho com listras verticais finas e um padrão discreto de pontos, leves manchas de umidade. Textura seamless que repete sem emenda, vista de frente, sem perspectiva, luz plana, 1024x1024, sem texto.
```

### T02 · Carpete

```text
Carpete baixo bege-oliva de escritório, fibras visíveis, desgaste irregular. Textura seamless que repete sem emenda, vista de cima, sem perspectiva, luz plana, 1024x1024, sem texto.
```

### T03 · Carpete encharcado

```text
Carpete bege-oliva encharcado com manchas escuras brilhantes de água. Textura seamless que repete sem emenda, vista de cima, sem perspectiva, luz plana, 1024x1024, sem texto.
```

### T04 · Forro

```text
Placa de forro branca encardida com furinhos, perfil metálico fino na borda. Textura seamless que repete sem emenda, vista de frente, sem perspectiva, luz plana, 1024x1024, sem texto.
```

### T05 · Painel de luz

```text
Difusor de luminária fluorescente com pequenos prismas e dois tubos por trás, branco levemente esverdeado. Textura de frente, sem perspectiva, 1024x512, sem texto.
```

### T06 · Plástico marfim

```text
Plástico marfim moldado envelhecido com riscos finos e amarelado nas bordas. Textura seamless que repete sem emenda, vista de frente, luz plana, 1024x1024, sem texto.
```

### T07 · Plástico derretido

```text
Plástico marfim escurecido e borbulhado por calor, marcas marrons. Textura seamless que repete sem emenda, vista de frente, luz plana, 1024x1024, sem texto.
```

### T08 · Placa de circuito

```text
Piso como placa de circuito verde com trilhas de cobre largas e pontos de solda, desgastado por passos. Textura seamless que repete sem emenda, vista de cima, sem perspectiva, luz plana, 1024x1024, sem texto.
```

### T09 · Latão

```text
Latão escovado antigo com manchas de oxidação. Textura seamless que repete sem emenda, vista de frente, luz plana, 1024x1024, sem texto.
```

### T10 · Porcelana trincada

```text
Porcelana marrom vitrificada com rachaduras finas. Textura seamless que repete sem emenda, vista de frente, luz plana, 1024x1024, sem texto.
```

### T11 · Capa de cabo

```text
Borracha preta de cabo elétrico com ranhuras e pequenos cortes. Textura seamless que repete sem emenda, vista de frente, luz plana, 1024x1024, sem texto.
```

### T12 · Cobre trançado

```text
Fios de cobre trançados em malha apertada, alguns escurecidos. Textura seamless que repete sem emenda, vista de frente, luz plana, 1024x1024, sem texto.
```

### T13 · Concreto de porão

```text
Concreto cinza úmido com marcas de fôrma e infiltração. Textura seamless que repete sem emenda, vista de frente, luz plana, 1024x1024, sem texto.
```

### T14 · Azulejo de piscina

```text
Azulejos quadrados pequenos brancos e azul claro com rejunte encardido. Textura seamless que repete sem emenda, vista de frente, luz plana, 1024x1024, sem texto.
```

### T15 · Granilite

```text
Piso de granilite cinza e rosado de galeria antiga, com juntas metálicas. Textura seamless que repete sem emenda, vista de cima, luz plana, 1024x1024, sem texto.
```

### T16 · Porta de aço

```text
Porta de enrolar de aço com lamelas, ferrugem e tinta descascada. Textura seamless que repete sem emenda, vista de frente, luz plana, 1024x1024, sem texto.
```

### T17 · Porta de madeira

```text
Porta de apartamento de madeira envernizada escura com olho mágico e maçaneta redonda, de frente, ocupando a imagem toda. Textura de porta inteira, sem perspectiva, 512x1024, sem texto.
```

### T18 · Asfalto de estacionamento

```text
Piso de concreto polido escuro com manchas de óleo e faixa amarela gasta. Textura seamless que repete sem emenda, vista de cima, luz plana, 1024x1024, sem texto.
```

### T19 · Mural de cortiça

```text
Cortiça com percevejos, papéis amarelados sem texto legível e fitas. Textura de frente, sem perspectiva, 1024x1024.
```

### T20 · Teia de cabos

```text
Emaranhado de fios pretos e coloridos sobre fundo transparente, para cobrir cantos. Textura de frente, PNG com fundo transparente, 1024x1024, sem texto.
```

### T21 · Manchas e queimados

```plain
Folha com oito decalques separados: queimado de tomada, mancha de umidade, rachadura, pegada molhada, fuligem, ferrugem, fita isolante colada, rabisco de giz. Fundo transparente, vista de frente, 1024x1024.
```

### T22 · Chiado de TV

```text
Estática de televisão analógica em preto e branco com linhas horizontais. Textura seamless que repete sem emenda, 512x512, sem texto.
```

## Interface

### U01 · HUD principal

```text
HUD de jogo em primeira pessoa sobre fundo preto: canto inferior com medidor de calor, carga em watts, bateria e CO2 em ponteiros e barras. Interface estilo VHS/CRT dos anos 90, cores âmbar e verde, limpa, sem marcas, 16:9.
```

### U02 · Medidor de carga

```text
Medidor analógico de ponteiro com zona verde, amarela e vermelha, moldura de baquelite. Interface de jogo estilo anos 90, fundo transparente, sem marcas.
```

### U03 · Termômetro de calor

```text
Barra vertical de calor feita com um filamento que vai do laranja ao branco. Interface de jogo estilo CRT, fundo escuro, sem texto.
```

### U04 · Inventário

```text
Tela de inventário como uma caixa de ferramentas aberta vista de cima com seis compartimentos vazios. Interface de jogo, textura de metal pintado, sem texto, 16:9.
```

### U05 · Mapa das tomadas

```text
Tela de mapa como diagrama elétrico: uma extensão com seis tomadas e linhas que se ramificam em camadas, pontos luminosos. Interface estilo CRT verde e âmbar, sem texto, 16:9.
```

### U06 · Ícones de itens

```text
Folha com 16 ícones quadrados no mesmo estilo: lanterna, pilha, plugue, benjamim, transformador, fusível, fita, café, pão de queijo, chave, mapa, fita VHS, lâmpada, luva, rádio, câmera. Ícones de jogo, traço claro em fundo escuro, sem texto.
```

### U07 · Ícones de estado

```text
Folha com 8 ícones de alerta: calor, choque, molhado, sem terra, apagão, ruído, anomalia, bateria fraca. Ícones de jogo âmbar em fundo preto, sem texto.
```

### U08 · Logo

```text
Logotipo com a palavra "BENJAMIM" em letras de plástico marfim antigo, a letra J como um cabo que termina num plugue de três pinos, leve brilho amarelo, fundo preto, sem outros textos.
```

### U09 · Menu principal

```text
Fundo de menu: uma extensão no escuro com um único plugue aceso, muito espaço vazio à esquerda para botões. Grão VHS, 16:9, sem texto.
```

### U10 · Pausa

```text
Tela de fita VHS pausada: imagem de corredor amarelo tremida com faixas de tracking. 16:9, sem texto.
```

### U11 · Morte

```text
Tela de televisão de tubo desligando, imagem encolhendo num ponto branco no centro, fundo preto. 16:9, sem texto.
```

### U12 · Carregando

```text
Um plugue se aproximando de uma tomada brasileira de três furos em close, fundo escuro, luz âmbar. 16:9, sem texto.
```

### U13 · Ficha do catálogo

```text
Ficha de arquivo de papel amarelado presa com clipe, espaço para foto polaroid e linhas vazias, carimbo vermelho borrado. Interface de jogo, sem texto legível.
```

### U14 · Controles de celular

```text
Conjunto de controles de toque para celular: joystick redondo e botões de lanterna, interagir, correr e inventário em formato de interruptores antigos. Fundo transparente, sem texto.
```

## Eventos e efeitos

### F01 · Surto

```text
Corredor amarelo no instante de um surto de energia, todas as lâmpadas estourando em branco, faíscas caindo. Quadro de jogo 3D semi-realista, grão VHS, 16:9, sem texto.
```

### F02 · Queda de tensão

```text
Mesmo corredor amarelo com a luz fraca e alaranjada, lâmpadas pela metade, sombras longas. Quadro de jogo 3D semi-realista, grão VHS, 16:9, sem texto.
```

### F03 · Apagão

```text
Escuridão quase total num corredor, só o círculo da lanterna revelando papel de parede e uma mão na borda. Quadro de jogo 3D semi-realista, grão VHS, 16:9, sem texto.
```

### F04 · Incêndio de emenda

```text
Régua dentro de um mundo pegando fogo nas emendas, plugues derretendo, fumaça preta. Quadro de jogo 3D semi-realista, grão VHS, 16:9, sem texto.
```

### F05 · Fusão de mundos

```text
Corredor de rodoviária se dissolvendo numa piscina de azulejo, a linha de fusão feita de faíscas. Quadro de jogo 3D semi-realista, grão VHS, 16:9, sem texto.
```

### F06 · Porta de terra

```text
Porta de retorno marcada com luz verde e um fio verde e amarelo no chão apontando para ela, num mundo escuro. Quadro de jogo 3D semi-realista, grão VHS, 16:9, sem texto.
```

### F07 · Choque no carpete

```text
Arcos elétricos correndo pelo carpete molhado em direção aos pés do jogador, em primeira pessoa. Quadro de jogo 3D semi-realista, grão VHS, 16:9, sem texto.
```

### F08 · Alucinação por CO2

```text
Corredor amarelo distorcido respirando, paredes curvando, imagem dupla e borda escura. Quadro de jogo 3D semi-realista, grão VHS, 16:9, sem texto.
```

### F09 · Voltar para casa

```text
Visão em primeira pessoa sendo puxada por um fio de cobre luminoso através de um túnel até o salão de plástico marfim. Quadro de jogo 3D semi-realista, 16:9, sem texto.
```

### F10 · Folha de faíscas

```text
Folha de animação 4x4 de uma faísca elétrica azul explodindo e sumindo, 16 quadros iguais em tamanho, fundo preto puro, sem texto.
```

## Placas e cartazes

### C01

```text
Cartaz antigo de segurança, amarelado, com o texto "NÃO LIGUE EXTENSÃO EM EXTENSÃO" e o desenho de réguas empilhadas pegando fogo. Vista de frente.
```

### C02

```text
Placa metálica de perigo enferrujada com um raio e o texto "ALTA TENSÃO". Vista de frente, fundo liso.
```

### C03

```text
Cartaz de repartição com o texto "AGUARDE SUA SENHA. NÃO FURE A FILA", letras datilografadas, fita nos cantos. Vista de frente.
```

### C04

```text
Aviso de condomínio impresso em impressora matricial com o texto "APAGUE A LUZ AO SAIR. O SÍNDICO VERÁ". Vista de frente.
```

### C05

```text
Bilhete à mão em papel de caderno rasgado com o texto "sem terra, sem volta", letra tremida. Vista de cima.
```

### C06

```text
Placa de piso molhado amarela em formato de cavalete com o desenho de um pé levando choque, sem texto. Vista 3/4, fundo liso.
```

## Capa e divulgação

### K01 · Capa

```text
Capa de jogo de terror: um técnico de costas com lanterna diante de um portal gigante em forma de tomada brasileira vazando luz amarela, silhueta deformada lá dentro, espaço no topo para o título. Pintura digital cinematográfica, vertical 2:3, sem texto, sem logotipos.
```

### K02 · Banner

```text
Seis portais em forma de tomada lado a lado, cada um mostrando um mundo diferente, o jogador pequeno no centro. Pintura digital cinematográfica, 21:9, sem texto.
```

### K03 · Miniatura

```text
Close de um rosto feito de tomada saindo de um papel de parede amarelo, luz dura de lanterna, alto contraste. 16:9, sem texto.
```

### K04 · Ícone do app

```text
Ícone quadrado: tomada brasileira de três furos em plástico marfim com luz amarela saindo dos furos, fundo preto. Simples e legível pequeno, 1:1, sem texto.
```
