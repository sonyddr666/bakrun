/* ══════════════════════════════════════════════════════════════
   BENJAMIM — Banco de Dados Principal (js/bj-data.js)
   24 Mundos, 20 Entidades, 8 Personagens, 35 Itens, Variantes,
   Distâncias, Upgrades, Ordens de Serviço, Fitas VHS e Bilhetes.
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const WORLDS = [
    {
      id: 'M01', name: 'Nível Amarelo',
      rule: 'Ensina a lanterna e a volta pela porta de terra.',
      residents: ['E03', 'E01'], amp: 10, volt: 127, watts: 180,
      objective: { type: 'collect', label: 'Coletar 3 pilhas de teste', params: { item: 'pilhas', count: 3 } },
      palette: { wall: 0xd6c865, floor: 0x6b612c, ceiling: 0xd4cfb6, fog: 0x2b2713, light: 0xfff0b0 },
      textures: { wall: 'wallpaper_yellow', floor: 'carpet', ceiling: 'ceiling_tile' },
      maze: { cellSize: 12, extraOpen: 0.2, doorChance: 0.22, mapSize: 96 }
    },
    {
      id: 'M02', name: 'Porão dos Cabos',
      rule: 'Cabos no chão ligam e desligam; cuidado com curtos.',
      residents: ['E02', 'E03'], amp: 10, volt: 127, watts: 220,
      objective: { type: 'activate', label: 'Rearmar 4 chaves de cabo', params: { prop: 'breaker_lever', count: 4 } },
      palette: { wall: 0x5c5e5a, floor: 0x3b3d3a, ceiling: 0x454744, fog: 0x161816, light: 0xffc97a },
      textures: { wall: 'concrete', floor: 'cable_rubber', ceiling: 'concrete' },
      maze: { cellSize: 10, extraOpen: 0.14, doorChance: 0.18, mapSize: 96 }
    },
    {
      id: 'M03', name: 'Lan House Infinita',
      rule: 'Um único PC ligado guarda a senha de saída.',
      residents: ['E08', 'E03'], amp: 10, volt: 127, watts: 260,
      objective: { type: 'find', label: 'Encontrar o PC ligado', params: { prop: 'crt_pc', count: 1 } },
      palette: { wall: 0x4a5568, floor: 0x2f3540, ceiling: 0x6a7280, fog: 0x0e1522, light: 0x7cb8ff },
      textures: { wall: 'concrete', floor: 'granilite', ceiling: 'ceiling_tile' },
      maze: { cellSize: 12, extraOpen: 0.28, doorChance: 0.15, mapSize: 96 }
    },
    {
      id: 'M04', name: 'Galeria Fechada',
      rule: 'Portas de aço sobem sozinhas. Não tire os olhos dos manequins.',
      residents: ['E13', 'E04'], amp: 10, volt: 127, watts: 250,
      objective: { type: 'activate', label: 'Fechar 3 portas de aço', params: { prop: 'steel_shutter', count: 3 } },
      palette: { wall: 0xa69f93, floor: 0x8a7d76, ceiling: 0xbcb7ad, fog: 0x201e1b, light: 0xe8e2d0 },
      textures: { wall: 'steel_door', floor: 'granilite', ceiling: 'ceiling_tile' },
      maze: { cellSize: 14, extraOpen: 0.3, doorChance: 0.25, mapSize: 96 }
    },
    {
      id: 'M05', name: 'Piscinas de Azulejo',
      rule: 'Silêncio absoluto. A água conduz eletricidade.',
      residents: ['E10', 'E06'], amp: 10, volt: 127, watts: 280,
      objective: { type: 'collect', label: 'Coletar 4 fusíveis secos', params: { item: 'fusivel_rolha', count: 4 } },
      palette: { wall: 0xd0e8f2, floor: 0x7ab8d9, ceiling: 0xe8f4f8, fog: 0x162d38, light: 0xc2ecff },
      textures: { wall: 'pool_tile', floor: 'pool_tile', ceiling: 'pool_tile' },
      maze: { cellSize: 14, extraOpen: 0.34, doorChance: 0.1, mapSize: 96 }
    },
    {
      id: 'M06', name: 'Estacionamento sem Fim',
      rule: 'Siga o alarme do seu carro sem ficar sem terra.',
      residents: ['E09', 'E01'], amp: 10, volt: 127, watts: 240,
      objective: { type: 'find', label: 'Encontrar seu carro pelo alarme', params: { prop: 'old_car', count: 1 } },
      palette: { wall: 0x525750, floor: 0x2c2f2d, ceiling: 0x454944, fog: 0x0f1812, light: 0x90d998 },
      textures: { wall: 'concrete', floor: 'parking_floor', ceiling: 'concrete' },
      maze: { cellSize: 16, extraOpen: 0.42, doorChance: 0.08, mapSize: 112 }
    },
    {
      id: 'M07', name: 'Repartição Pública',
      rule: 'Pegue senha e não fure a fila.',
      residents: ['E11', 'E08'], amp: 10, volt: 127, watts: 230,
      objective: { type: 'deliver', label: 'Entregar senha no guichê', params: { item: 'senha_fila', prop: 'ticket_booth', count: 1 } },
      palette: { wall: 0xc2b89b, floor: 0x7d7564, ceiling: 0xd4cfc0, fog: 0x26231a, light: 0xf0ead2 },
      textures: { wall: 'ivory_plastic', floor: 'granilite', ceiling: 'ceiling_tile' },
      maze: { cellSize: 12, extraOpen: 0.2, doorChance: 0.28, mapSize: 96 }
    },
    {
      id: 'M08', name: 'Escola à Noite',
      rule: 'O sinal muda as salas de lugar. Colete os bilhetes antes do toque.',
      residents: ['E12', 'E13'], amp: 10, volt: 127, watts: 290,
      objective: { type: 'collect', label: 'Coletar 5 bilhetes escolares', params: { item: 'ordem_servico', count: 5 } },
      palette: { wall: 0xc9c2ae, floor: 0x7a2b25, ceiling: 0xd9d4c6, fog: 0x1a1414, light: 0xe6d8b8 },
      textures: { wall: 'cork_board', floor: 'granilite', ceiling: 'ceiling_tile' },
      maze: { cellSize: 12, extraOpen: 0.22, doorChance: 0.35, mapSize: 96 }
    },
    {
      id: 'M09', name: 'Hospital Desligado',
      rule: 'Só o gerador mantém as luzes. Exige 20 A e 220 V.',
      residents: ['E06', 'E19'], amp: 20, volt: 220, watts: 520,
      objective: { type: 'activate', label: 'Ligar 3 geradores', params: { prop: 'generator', count: 3 } },
      palette: { wall: 0x8ea396, floor: 0x5c6b63, ceiling: 0xaab8b0, fog: 0x121c17, light: 0x7effb0 },
      textures: { wall: 'pool_tile', floor: 'granilite', ceiling: 'ceiling_tile' },
      maze: { cellSize: 12, extraOpen: 0.16, doorChance: 0.32, mapSize: 108 }
    },
    {
      id: 'M10', name: 'Mercado Depois das 22h',
      rule: 'Reponha os produtos e saia antes da ronda do Plantão.',
      residents: ['E13', 'E18'], amp: 20, volt: 127, watts: 490,
      objective: { type: 'deliver', label: 'Repor 6 produtos nas gôndolas', params: { item: 'pao_de_queijo', prop: 'market_shelf', count: 6 } },
      palette: { wall: 0xc8ccd0, floor: 0xb0b5ba, ceiling: 0xd6dade, fog: 0x141820, light: 0xd6ebff },
      textures: { wall: 'ivory_plastic', floor: 'granilite', ceiling: 'light_panel' },
      maze: { cellSize: 14, extraOpen: 0.38, doorChance: 0.12, mapSize: 112 }
    },
    {
      id: 'M11', name: 'Condomínio',
      rule: 'Uma porta de cada andar está errada. Apague a luz ao sair.',
      residents: ['E12', 'E04'], amp: 10, volt: 127, watts: 270,
      objective: { type: 'find', label: 'Encontrar a porta errada', params: { prop: 'apt_door', count: 1 } },
      palette: { wall: 0xa89476, floor: 0x6b5640, ceiling: 0xbfbaa8, fog: 0x211b13, light: 0xffd28a },
      textures: { wall: 'wood_door', floor: 'granilite', ceiling: 'ceiling_tile' },
      maze: { cellSize: 10, extraOpen: 0.15, doorChance: 0.45, mapSize: 96 }
    },
    {
      id: 'M12', name: 'Rodoviária das 3h',
      rule: 'Embarque só no ônibus certo. Fique fora do alcance do Leiturista.',
      residents: ['E01', 'E11'], amp: 10, volt: 127, watts: 310,
      objective: { type: 'find', label: 'Embarcar no ônibus certo', params: { prop: 'night_bus', count: 1 } },
      palette: { wall: 0x696e75, floor: 0x3b3e42, ceiling: 0x52575e, fog: 0x101318, light: 0xffe0a3 },
      textures: { wall: 'concrete', floor: 'parking_floor', ceiling: 'steel_door' },
      maze: { cellSize: 16, extraOpen: 0.4, doorChance: 0.1, mapSize: 112 }
    },
    {
      id: 'M13', name: 'Usina Afogada',
      rule: 'Suba antes da água inundar. Tensão de 220 V.',
      residents: ['E10', 'E06'], amp: 20, volt: 220, watts: 620,
      objective: { type: 'escape', label: 'Alcançar a saída antes da cheia (180 s)', params: { timeLimit: 180 } },
      palette: { wall: 0x4d595c, floor: 0x243b45, ceiling: 0x3d484b, fog: 0x1c140a, light: 0xff9d42 },
      textures: { wall: 'concrete', floor: 'pool_tile', ceiling: 'steel_door' },
      maze: { cellSize: 14, extraOpen: 0.28, doorChance: 0.12, mapSize: 112 }
    },
    {
      id: 'M14', name: 'Subestação',
      rule: 'Não encoste nas grades. O Relógio de Luz dispara perto do perigo.',
      residents: ['E14', 'E10'], amp: 20, volt: 220, watts: 640,
      objective: { type: 'activate', label: 'Isolar 4 chaves de porcelana', params: { prop: 'porcelain_insulator', count: 4 } },
      palette: { wall: 0x383e4a, floor: 0x42403c, ceiling: 0x161a24, fog: 0x0a1120, light: 0x6ea8ff },
      textures: { wall: 'steel_door', floor: 'concrete', ceiling: 'cable_rubber' },
      maze: { cellSize: 16, extraOpen: 0.36, doorChance: 0.1, mapSize: 112 }
    },
    {
      id: 'M15', name: 'Feira Abandonada',
      rule: 'O fogo atrai o Enxame de Filamento. Apague os tachos.',
      residents: ['E05', 'E19'], amp: 10, volt: 127, watts: 260,
      objective: { type: 'activate', label: 'Apagar 3 tachos em chamas', params: { prop: 'market_stall', count: 3 } },
      palette: { wall: 0x855a3b, floor: 0x38332c, ceiling: 0x1f1916, fog: 0x1c120a, light: 0xffb35c },
      textures: { wall: 'cork_board', floor: 'parking_floor', ceiling: 'concrete' },
      maze: { cellSize: 14, extraOpen: 0.35, doorChance: 0.08, mapSize: 96 }
    },
    {
      id: 'M16', name: 'Videolocadora',
      rule: 'Rebobine a fita certa. Cuidado com a TV de Tubo.',
      residents: ['E16', 'E07'], amp: 10, volt: 127, watts: 240,
      objective: { type: 'find', label: 'Rebobinar a fita VHS correta', params: { prop: 'vhs_shelf', count: 1 } },
      palette: { wall: 0x5c3c6e, floor: 0x3b2447, ceiling: 0x70587f, fog: 0x170c1f, light: 0xd79eff },
      textures: { wall: 'ivory_plastic', floor: 'carpet', ceiling: 'ceiling_tile' },
      maze: { cellSize: 10, extraOpen: 0.2, doorChance: 0.16, mapSize: 96 }
    },
    {
      id: 'M17', name: 'Parquinho de Shopping',
      rule: 'Escorregadores levam a camadas fundas.',
      residents: ['E05', 'E13'], amp: 10, volt: 127, watts: 290,
      objective: { type: 'collect', label: 'Coletar 5 fichas do parquinho', params: { item: 'senha_fila', count: 5 } },
      palette: { wall: 0xc26c5f, floor: 0x3a6a8c, ceiling: 0x806a8a, fog: 0x1c1220, light: 0xffd1e0 },
      textures: { wall: 'ivory_plastic', floor: 'carpet', ceiling: 'ceiling_tile' },
      maze: { cellSize: 12, extraOpen: 0.3, doorChance: 0.14, mapSize: 96 }
    },
    {
      id: 'M18', name: 'Central Telefônica',
      rule: 'Atenda apenas o telefone certo. O Rádio manda pedidos falsos.',
      residents: ['E17', 'E08'], amp: 10, volt: 127, watts: 250,
      objective: { type: 'find', label: 'Atender o telefone com o código', params: { prop: 'rotary_phone', count: 1 } },
      palette: { wall: 0x8a7d56, floor: 0x4f4733, ceiling: 0x6e654b, fog: 0x1b170d, light: 0xf7d87c },
      textures: { wall: 'cork_board', floor: 'carpet', ceiling: 'ceiling_tile' },
      maze: { cellSize: 12, extraOpen: 0.18, doorChance: 0.22, mapSize: 96 }
    },
    {
      id: 'M19', name: 'Fábrica de Lâmpadas',
      rule: 'Vidro no chão faz barulho. Exige 220 V.',
      residents: ['E05', 'E19'], amp: 10, volt: 220, watts: 350,
      objective: { type: 'collect', label: 'Coletar 4 lâmpadas intactas', params: { item: 'lampada_isca', count: 4 } },
      palette: { wall: 0x666156, floor: 0x3d3a34, ceiling: 0x4d4940, fog: 0x1e1b10, light: 0xfff0aa },
      textures: { wall: 'concrete', floor: 'granilite', ceiling: 'light_panel' },
      maze: { cellSize: 14, extraOpen: 0.28, doorChance: 0.12, mapSize: 96 }
    },
    {
      id: 'M20', name: 'Dentro do Cabo',
      rule: 'Corra entre os pulsos de energia. Tensão de 220 V.',
      residents: ['E10', 'E15'], amp: 10, volt: 220, watts: 380,
      objective: { type: 'escape', label: 'Atravessar o cabo entre os pulsos', params: { timeLimit: 150 } },
      palette: { wall: 0x995a33, floor: 0x1f1e1d, ceiling: 0x7a4829, fog: 0x170d06, light: 0xffd7a8 },
      textures: { wall: 'copper_braid', floor: 'cable_rubber', ceiling: 'copper_braid' },
      maze: { cellSize: 10, extraOpen: 0.12, doorChance: 0.08, mapSize: 96 }
    },
    {
      id: 'M21', name: 'Dentro da TV',
      rule: 'O chiado esconde passagens. Encontre a porta sólida.',
      residents: ['E07', 'E16'], amp: 10, volt: 127, watts: 320,
      objective: { type: 'find', label: 'Encontrar a porta colorida', params: { prop: 'apt_door', count: 1 } },
      palette: { wall: 0x9a9a9a, floor: 0x555555, ceiling: 0x808080, fog: 0x191919, light: 0xe6e6e6 },
      textures: { wall: 'tv_static', floor: 'tv_static', ceiling: 'tv_static' },
      maze: { cellSize: 12, extraOpen: 0.26, doorChance: 0.18, mapSize: 96 }
    },
    {
      id: 'M22', name: 'Cidade dos Postes',
      rule: 'Não corra sobre os fios. Exige 20 A e 220 V.',
      residents: ['E15', 'E14'], amp: 20, volt: 220, watts: 580,
      objective: { type: 'activate', label: 'Ligar 3 transformadores de poste', params: { prop: 'pole_transformer', count: 3 } },
      palette: { wall: 0x454a54, floor: 0x262930, ceiling: 0x0e111a, fog: 0x0c0f18, light: 0xffd27d },
      textures: { wall: 'concrete', floor: 'cable_rubber', ceiling: 'tv_static' },
      maze: { cellSize: 16, extraOpen: 0.36, doorChance: 0.06, mapSize: 112 }
    },
    {
      id: 'M23', name: 'Festa Junina Vazia',
      rule: 'A fogueira é o único abrigo. Sanidade cai no escuro.',
      residents: ['E11', 'E17'], amp: 10, volt: 127, watts: 300,
      objective: { type: 'collect', label: 'Acender 4 lamparinas juninas', params: { item: 'lampada_isca', count: 4 } },
      palette: { wall: 0x6e472c, floor: 0x3b2c1e, ceiling: 0x140f1a, fog: 0x1c0f08, light: 0xff9436 },
      textures: { wall: 'cork_board', floor: 'parking_floor', ceiling: 'concrete' },
      maze: { cellSize: 14, extraOpen: 0.38, doorChance: 0.08, mapSize: 96 }
    },
    {
      id: 'M24', name: 'Quadro de Força',
      rule: 'Final: rearme os disjuntores na ordem revelada pelas fitas VHS.',
      residents: ['E20', 'E14', 'E10'], amp: 20, volt: 220, watts: 700,
      objective: { type: 'sequence', label: 'Rearmar disjuntores na ordem certa', params: { prop: 'giant_breaker', sequence: [3, 1, 4, 2] } },
      palette: { wall: 0x2b2824, floor: 0x142e1b, ceiling: 0x1b1917, fog: 0x0b0805, light: 0xffaa33 },
      textures: { wall: 'porcelain', floor: 'pcb', ceiling: 'copper_braid' },
      maze: { cellSize: 16, extraOpen: 0.4, doorChance: 0.1, mapSize: 112 }
    }
  ];

  const ENTITIES = [
    { id: 'E01', name: 'Leiturista', rule: 'Lê o seu consumo; se terminar, corta sua energia.', defense: 'Apagar a lanterna.', far: 'Lê vários mundos ao mesmo tempo.', behavior: 'reader' },
    { id: 'E02', name: 'Gambiarra', rule: 'Emaranhado de cabos que rouba plugues.', defense: 'Desplugar o que estiver ligado.', far: 'Teia que fecha corredores.', behavior: 'thief' },
    { id: 'E03', name: 'Zumbido', rule: 'Invisível; o som de 60 Hz sobe quando chega.', defense: 'Parar e ouvir.', far: 'Imita a sua própria voz.', behavior: 'sound' },
    { id: 'E04', name: 'Cara de Tomada', rule: 'Finge ser porta-tomada.', defense: 'Não plugar no que olha para você.', far: 'Parede inteira de caras.', behavior: 'mimicDoor' },
    { id: 'E05', name: 'Enxame de Filamento', rule: 'Vai para a luz.', defense: 'Jogar uma lâmpada isca longe.', far: 'Forma um corpo humano.', behavior: 'lightSeeker' },
    { id: 'E06', name: 'Faxineira do Carpete', rule: 'Limpa tudo que está no molhado.', defense: 'Ficar no seco.', far: 'Alaga o andar inteiro.', behavior: 'wetCleaner' },
    { id: 'E07', name: 'Monitor', rule: 'Criança com cabeça de TV que mostra suas costas.', defense: 'Virar para trás.', far: 'Mostra você segundos no futuro.', behavior: 'watcherBack' },
    { id: 'E08', name: 'Estagiário', rule: 'Repete a mesma frase e copia vozes.', defense: 'Interagir para fazer uma pergunta.', far: 'Usa o rosto de um conhecido.', behavior: 'mimic' },
    { id: 'E09', name: 'Sombra de 2 Pinos', rule: 'Aparece quando você está sem fio terra.', defense: 'Achar aterramento.', far: 'Toma o seu lugar.', behavior: 'groundShadow' },
    { id: 'E10', name: 'O Curto', rule: 'Esfera de raio que anda no teto.', defense: 'Atrair para a água.', far: 'Se divide em várias.', behavior: 'ceilingOrb' },
    { id: 'E11', name: 'A Fila', rule: 'Gente sem rosto bloqueando a passagem.', defense: 'Ter uma senha de fila e esperar.', far: 'A fila atravessa mundos.', behavior: 'queue' },
    { id: 'E12', name: 'Síndico', rule: 'Cobra o que está escrito nas placas.', defense: 'Obedecer às placas.', far: 'As regras mudam sozinhas.', behavior: 'signs' },
    { id: 'E13', name: 'Manequins de Vitrine', rule: 'Andam quando ninguém está olhando.', defense: 'Manter à vista.', far: 'Se vestem como você.', behavior: 'weeping' },
    { id: 'E14', name: 'Relógio de Luz', rule: 'O disco gira mais rápido perto do perigo.', defense: 'Fugir quando dispara.', far: 'Vira um gigante que caminha.', behavior: 'meter' },
    { id: 'E15', name: 'Preguiça de Fio', rule: 'Desce do teto soltando cabos.', defense: 'Não correr.', far: 'Um bando no escuro.', behavior: 'ceilingDrop' },
    { id: 'E16', name: 'TV de Tubo', rule: 'Reprisa sua última morte no corredor.', defense: 'Tirar da tomada.', far: 'Reprisa a morte que ainda não houve.', behavior: 'tvReplay' },
    { id: 'E17', name: 'Rádio', rule: 'Chama com pedidos falsos.', defense: 'Só responder com o código.', far: 'Manda ordens de serviço falsas.', behavior: 'radioFake' },
    { id: 'E18', name: 'Plantão', rule: 'Vigia noturno com cabeça de lanterna.', defense: 'Não ser iluminado.', far: 'Vários fachos cruzados.', behavior: 'patrolLight' },
    { id: 'E19', name: 'Fusível Queimado', rule: 'Corre para dentro de você e explode.', defense: 'Vidro e distância.', far: 'Nunca para de queimar.', behavior: 'kamikaze' },
    { id: 'E20', name: 'Apagão', rule: 'Chefe: escuridão que avança no disjuntor caído.', defense: 'Rearmar o quadro.', far: 'Engole a Régua.', behavior: 'boss' }
  ];

  const CHARACTERS = [
    { id: 'benjamim', name: 'Benjamim', role: 'Técnico novato (jogador)', ref: 'P01', desc: 'Macacão azul-petróleo, luvas isolantes amarelas e rolo de fio terra nas costas.' },
    { id: 'dona_neusa', name: 'Dona Neusa', role: 'Zeladora do café', ref: 'P03', desc: 'Cuida da garrafa térmica e conhece as regras da Régua.' },
    { id: 'porteiro', name: 'Porteiro de Porcelana', role: 'Guardião da Régua', ref: 'P04', desc: 'Isolador de poste vivo com vara de manobra; entrega o primeiro plugue.' },
    { id: 'velho_terra', name: 'Velho Terra', role: 'Guia do retorno', ref: 'P05', desc: 'Amarrado a um fio verde e amarelo; ensina a nunca entrar sem terra.' },
    { id: 'pilha', name: 'Pilha', role: 'Ajudante de carga', ref: 'P06', desc: 'Pequena criatura animada cuja barra de carga nunca chega a 100%.' },
    { id: 'camelo', name: 'Camelô de Adaptador', role: 'Mercador', ref: 'P07', desc: 'Troca peças, pilhas e benjamins por créditos e fotos de anomalias.' },
    { id: 'moca_guiche', name: 'Moça do Guichê', role: 'Registros e ordens', ref: 'P08', desc: 'Controla as ordens de serviço e libera o acesso ao Quadro de Força.' },
    { id: 'tecnico_anterior', name: 'Técnico Anterior', role: 'Desaparecido', ref: 'P09', desc: 'Existe apenas nas fitas VHS e nos bilhetes deixados pelos mundos.' }
  ];

  const VARIANTS = [
    { id: 'V01', name: 'Alagado', desc: 'Alagado até o joelho, água parada refletindo as luzes.' },
    { id: 'V02', name: 'Papelão', desc: 'Tudo de papelão e fita adesiva, como maquete.' },
    { id: 'V03', name: 'Anos 1970', desc: 'Madeira escura, equipamentos analógicos.' },
    { id: 'V04', name: 'Invertido', desc: 'Teto e chão trocados, móveis presos no alto.' },
    { id: 'V05', name: 'PlayStation 1', desc: 'Poucos polígonos e textura tremida.' },
    { id: 'V06', name: 'Raízes de Cabo', desc: 'Cabos pretos crescendo como raízes por todo lado.' },
    { id: 'V07', name: 'Neve', desc: 'Coberto de neve fina, frio azulado.' },
    { id: 'V08', name: 'Natal', desc: 'Decorado de Natal com pisca-pisca, ninguém presente.' },
    { id: 'V09', name: 'Copa do Mundo', desc: 'Decorado em verde e amarelo desbotado.' },
    { id: 'V10', name: 'Escala de Boneca', desc: 'O jogador parece grande demais.' },
    { id: 'V11', name: 'Gigante', desc: 'O jogador parece do tamanho de uma formiga.' },
    { id: 'V12', name: 'Queimado', desc: 'Paredes carbonizadas e brasas.' },
    { id: 'V13', name: 'Musgo', desc: 'Tomado por musgo e plantas sob luz fria.' },
    { id: 'V14', name: 'Areia', desc: 'Invadido por areia até metade das portas.' },
    { id: 'V15', name: 'Emergência', desc: 'Monocromático vermelho de emergência.' },
    { id: 'V16', name: 'Sem Sinal', desc: 'Monocromático azul de tela sem sinal.' },
    { id: 'V17', name: 'Espelhado', desc: 'Tudo duplicado num eixo central.' },
    { id: 'V18', name: 'Repetido', desc: 'O mesmo objeto aparece cem vezes.' },
    { id: 'V19', name: 'Recém-Inaugurado', desc: 'Limpo demais e claro demais.' },
    { id: 'V20', name: 'Abandonado', desc: 'Cem anos de poeira e desabamento.' },
    { id: 'V21', name: 'Massinha', desc: 'Estilo massinha de modelar.' },
    { id: 'V22', name: 'Desenho Técnico', desc: 'Linhas brancas sobre fundo azul.' },
    { id: 'V23', name: 'Plástico Bolha', desc: 'Paredes de plástico bolha e isopor.' },
    { id: 'V24', name: 'Gravidade Torta', desc: 'Água e objetos flutuando.' },
    { id: 'V25', name: 'Velas', desc: 'Só iluminado por velas.' },
    { id: 'V26', name: 'Fotos 3x4', desc: 'Paredes forradas de retratos sem rosto.' },
    { id: 'V27', name: 'Azulejo', desc: 'Inteiro em azulejo de banheiro.' },
    { id: 'V28', name: 'Céu Falso', desc: 'Céu pintado no teto com nuvens falsas.' },
    { id: 'V29', name: 'Neblina Densa', desc: 'Só três metros de visão.' },
    { id: 'V30', name: 'Vazamento', desc: 'Peças de outro mundo atravessando as paredes.' }
  ];

  const DISTANCES = {
    D1: { id: 'D1', name: 'Perto (0–10 m)', desc: 'Cópia quase fiel da sala original.', heatMult: 1.0, deform: 0.0, rewardMult: 1.0 },
    D2: { id: 'D2', name: 'Médio (10–50 m)', desc: 'Geometria torta, cores erradas, objetos repetidos.', heatMult: 1.45, deform: 0.5, rewardMult: 1.5 },
    D3: { id: 'D3', name: 'Longe (50+ m)', desc: 'Regras quebradas, teto vira chão, entidades maiores.', heatMult: 2.0, deform: 1.0, rewardMult: 2.2 }
  };

  const ITEMS = [
    { id: 'lanterna', name: 'Lanterna', category: 'ferramenta', stack: 1, value: 40, ref: 'O01', desc: 'Lanterna metálica antiga de mão com fita isolante no cabo.' },
    { id: 'lanterna_cabeca', name: 'Lanterna de Cabeça', category: 'equipamento', stack: 1, value: 110, ref: 'O02', desc: 'Aumenta o alcance da luz e reduz o dreno de bateria.' },
    { id: 'multimetro', name: 'Multímetro', category: 'ferramenta', stack: 1, value: 85, ref: 'O03', desc: 'Mede tensão (127/220 V) e corrente antes de plugar.' },
    { id: 'chave_teste', name: 'Chave de Teste', category: 'ferramenta', stack: 1, value: 55, ref: 'O04', desc: 'Revela Caras de Tomada disfarçadas nas paredes.' },
    { id: 'alicate', name: 'Alicate Isolado', category: 'ferramenta', stack: 1, value: 65, ref: 'O05', desc: 'Ajuda a cortar emendas e soltar plugues travados.' },
    { id: 'fita_isolante', name: 'Fita Isolante', category: 'consumivel', stack: 5, value: 25, ref: 'O06', desc: 'Reduz 15% de calor ou repara um plugue queimado.' },
    { id: 'luvas', name: 'Luvas Isolantes', category: 'equipamento', stack: 1, value: 90, ref: 'O07', desc: 'Protege contra choques em carpetes molhados e painéis.' },
    { id: 'botas', name: 'Botas de Segurança', category: 'equipamento', stack: 1, value: 95, ref: 'O08', desc: 'Sola grossa de borracha: imunidade contra choque no chão.' },
    { id: 'plugue_comum', name: 'Plugue 3 Pinos', category: 'plugue', stack: 1, value: 60, ref: 'O09', desc: 'Plugue brasileiro de 10 A com pino terra (retorno marcado).' },
    { id: 'plugue_raro', name: 'Plugue Raro', category: 'plugue', stack: 1, value: 180, ref: 'O10', desc: 'Baquelite preta e pinos de latão. Leva a mundos raros.' },
    { id: 'plugue_lendario', name: 'Plugue Lendário', category: 'plugue', stack: 1, value: 420, ref: 'O11', desc: 'Porcelana trincada com raízes. Acesso ao Quadro de Força.' },
    { id: 'plugue_2pinos', name: 'Plugue 2 Pinos', category: 'plugue', stack: 1, value: 35, ref: 'O12', desc: 'Sem pino terra! Porta de retorno fica oculta.' },
    { id: 'plugue_20a', name: 'Plugue 20 A', category: 'plugue', stack: 1, value: 140, ref: 'O13', desc: 'Pinos grossos de borracha vermelha. Só entra em tomada 20 A.' },
    { id: 'benjamim_t', name: 'Benjamim em T', category: 'adaptador', stack: 2, value: 130, ref: 'O14', desc: 'Junta dois plugues numa mesma tomada. Funde dois mundos.' },
    { id: 'adaptador_10_20', name: 'Adaptador 10A→20A', category: 'adaptador', stack: 2, value: 90, ref: 'O15', desc: 'Força plugue 20 A em tomada 10 A. Mais prêmio e mais calor.' },
    { id: 'transformador', name: 'Transformador', category: 'equipamento', stack: 1, value: 160, ref: 'O16', desc: 'Converte 127/220 V. Evita queimar a lanterna em mundos 220 V.' },
    { id: 'fusivel_rolha', name: 'Fusível de Rolha', category: 'componente', stack: 5, value: 35, ref: 'O17', desc: 'Peça de porcelana usada para rearmar quadros e ordens.' },
    { id: 'disjuntor', name: 'Disjuntor', category: 'componente', stack: 3, value: 70, ref: 'O18', desc: 'Usado para upgrades de proteção na bancada.' },
    { id: 'dr', name: 'DR (Salva-Vidas)', category: 'equipamento', stack: 1, value: 190, ref: 'O19', desc: 'Salva você de um golpe letal automaticamente e se consome.' },
    { id: 'rolo_cabo', name: 'Rolo de Cabo Grosso', category: 'componente', stack: 3, value: 80, ref: 'O20', desc: 'Reduz deformação e calor em extensões longas.' },
    { id: 'pilhas', name: 'Pilhas Grandes', category: 'consumivel', stack: 6, value: 20, ref: 'O21', desc: 'Recarrega +50% da bateria da lanterna.' },
    { id: 'lampada_isca', name: 'Lâmpada Isca', category: 'consumivel', stack: 4, value: 30, ref: 'O22', desc: 'Arremesse [G] para atrair Enxames de Filamento por 15 s.' },
    { id: 'filmadora_vhs', name: 'Filmadora VHS', category: 'ferramenta', stack: 1, value: 150, ref: 'O23', desc: 'Permite fotografar [P] entidades e anomalias para o catálogo.' },
    { id: 'fita_vhs', name: 'Fita VHS', category: 'historia', stack: 5, value: 50, ref: 'O24', desc: 'Gravação do Técnico Anterior. Assista na TV da Régua.' },
    { id: 'walkie_talkie', name: 'Walkie-Talkie', category: 'ferramenta', stack: 1, value: 75, ref: 'O25', desc: 'Capta ordens e sinais distantes.' },
    { id: 'medidor_co2', name: 'Medidor de CO2', category: 'ferramenta', stack: 1, value: 65, ref: 'O26', desc: 'Mostra leituras exatas de CO2 e estabilidade no HUD.' },
    { id: 'detector_zumbido', name: 'Detector de Zumbido', category: 'ferramenta', stack: 1, value: 90, ref: 'O27', desc: 'Bipa mais rápido conforme a entidade mais próxima.' },
    { id: 'cafe', name: 'Café da Dona Neusa', category: 'consumivel', stack: 3, value: 22, ref: 'O28', desc: 'Recupera +35 de sanidade e zera o stress.' },
    { id: 'pao_de_queijo', name: 'Pão de Queijo', category: 'consumivel', stack: 4, value: 20, ref: 'O29', desc: 'Enche o fôlego e impede gasto por 20 segundos.' },
    { id: 'ordem_servico', name: 'Ordem de Serviço', category: 'historia', stack: 5, value: 15, ref: 'O30', desc: 'Prancheta com tarefas e anotações de serviço.' },
    { id: 'cracha', name: 'Crachá Antigo', category: 'chave', stack: 1, value: 45, ref: 'O31', desc: 'Crachá desbotado que libera portas de repartição.' },
    { id: 'mapa_papel', name: 'Mapa de Papel', category: 'ferramenta', stack: 1, value: 60, ref: 'O32', desc: 'Revela o minimapa no painel [M] mesmo sem sinal.' },
    { id: 'senha_fila', name: 'Senha de Fila', category: 'chave', stack: 5, value: 15, ref: 'O33', desc: 'Permite passar pela Fila sem ser punido.' },
    { id: 'chave_mestra', name: 'Chave Mestra', category: 'chave', stack: 1, value: 140, ref: 'O34', desc: 'Molho pesado que abre portas trancadas comuns.' },
    { id: 'agua_amendoas', name: 'Água de Amêndoas', category: 'consumivel', stack: 4, value: 30, ref: 'O28', desc: 'Restaura sanidade e reduz o colapso dimensional.' }
  ];

  const UPGRADES = [
    { id: 'caboGrosso', name: 'Cabo Grosso', cost: 160, items: { rolo_cabo: 1 }, desc: 'Deforma menos os mundos distantes e reduz 25% do aquecimento.' },
    { id: 'filtroLinha', name: 'Filtro de Linha', cost: 200, items: { disjuntor: 1 }, desc: 'Aguenta um surto elétrico sem derrubar o disjuntor.' },
    { id: 'slotDR', name: 'Proteção DR', cost: 240, items: { dr: 1 }, desc: 'Instala proteção diferencial na Régua (+resistência a choque).' },
    { id: 'tomada20A', name: 'Segunda Tomada 20 A', cost: 300, items: { fusivel_rolha: 2 }, desc: 'Converte a tomada 5 da Régua para suportar 20 A.' },
    { id: 'bateriaReforcada', name: 'Bateria Reforçada', cost: 140, items: { pilhas: 2 }, desc: 'Dobra a duração da lanterna em campo.' },
    { id: 'mochila', name: 'Cinto Expandido', cost: 180, items: { fita_isolante: 2 }, desc: 'Adiciona +2 espaços de inventário (6 → 8).' },
    { id: 'ventilacao', name: 'Ventilação da Régua', cost: 220, items: { rolo_cabo: 1 }, desc: 'Resfria os mundos e reduz em 30% a taxa de calor.' }
  ];

  const ORDERS = [
    { id: 'OS01', title: 'Primeira Leitura', worldId: 'M01', reward: 90, desc: 'Entre no Nível Amarelo, colete 3 pilhas e volte vivo.' },
    { id: 'OS02', title: 'Curto no Porão', worldId: 'M02', reward: 120, desc: 'Rearme 4 chaves no Porão dos Cabos.' },
    { id: 'OS03', title: 'PC Ligado', worldId: 'M03', reward: 130, desc: 'Localize o único computador ativo na Lan House Infinita.' },
    { id: 'OS04', title: 'Vitrine Aberta', worldId: 'M04', reward: 140, desc: 'Feche 3 portas de aço na Galeria Fechada.' },
    { id: 'OS05', title: 'Fusíveis Secos', worldId: 'M05', reward: 160, desc: 'Recupere 4 fusíveis nas Piscinas de Azulejo.' },
    { id: 'OS06', title: 'Alarme no Subsolo', worldId: 'M06', reward: 145, desc: 'Ache seu carro pelo som no Estacionamento sem Fim.' },
    { id: 'OS07', title: 'Protocolo Carimbado', worldId: 'M07', reward: 150, desc: 'Entregue sua senha no guichê da Repartição Pública.' },
    { id: 'OS08', title: 'Sinal das 23h', worldId: 'M08', reward: 165, desc: 'Recolha 5 bilhetes na Escola à Noite.' },
    { id: 'OS09', title: 'Energia de Emergência', worldId: 'M09', reward: 250, desc: 'Ligue os 3 geradores do Hospital Desligado (20 A / 220 V).' },
    { id: 'OS10', title: 'Turno da Madrugada', worldId: 'M10', reward: 240, desc: 'Reponha 6 produtos nas gôndolas do Mercado.' },
    { id: 'OS11', title: 'Apartamento Errado', worldId: 'M11', reward: 155, desc: 'Identifique a porta que não pertence ao Condomínio.' },
    { id: 'OS12', title: 'Ônibus das 3h', worldId: 'M12', reward: 175, desc: 'Embarque no ônibus correto da Rodoviária das 3h.' },
    { id: 'OS13', title: 'Comporta Aberta', worldId: 'M13', reward: 300, desc: 'Escape da Usina Afogada antes que a água suba.' },
    { id: 'OS14', title: 'Isolamento de Alta', worldId: 'M14', reward: 310, desc: 'Desarme 4 isoladores de porcelana na Subestação.' },
    { id: 'OS15', title: 'Tacho Fumegando', worldId: 'M15', reward: 170, desc: 'Apague 3 focos de fogo na Feira Abandonada.' },
    { id: 'OS16', title: 'Rebobinar Antes de Devolver', worldId: 'M16', reward: 180, desc: 'Encontre e rebobine a fita certa na Videolocadora.' }
  ];

  const TAPES = [
    { id: 'VHS01', title: 'Fita 01 — Primeiro Dia', text: 'Se você está ouvindo isso, achou a extensão. A regra número um é simples: a energia nunca aumenta. Ela só estica até longe demais.' },
    { id: 'VHS02', title: 'Fita 02 — Pino Terra', text: 'Nunca aceite um plugue de dois pinos sem saber o caminho de volta. Sem terra, a porta não acende verde. Eu aprendi tarde.' },
    { id: 'VHS03', title: 'Fita 03 — O Benjamim', text: 'Dois plugues numa tomada misturam as salas. Já vi ônibus parado dentro de piscina. O calor sobe em dobro, mas o prêmio também.' },
    { id: 'VHS04', title: 'Fita 04 — 127 e 220', text: 'Cheque a tensão antes de ligar a lanterna. Num mundo 220 V sem transformador, o filamento chora e a bateria evapora.' },
    { id: 'VHS05', title: 'Fita 05 — O Zumbido', text: '60 hertz não é defeito da lâmpada. Quando o grave sobe, pare de andar. Ele só ouve quem se mexe.' },
    { id: 'VHS06', title: 'Fita 06 — Dona Neusa', text: 'O café dela segura a cabeça no lugar. Quando o CO2 sobe e as paredes começam a respirar, volte para o balcão.' },
    { id: 'VHS07', title: 'Fita 07 — Apagão', text: 'Quando o disjuntor cai, todas as tomadas abrem por 60 segundos. Corre pro quadro e rearma as alavancas em ordem.' },
    { id: 'VHS08', title: 'Fita 08 — O Leiturista', text: 'Ele não quer você. Quer o seu consumo. Apaga a lanterna quando ver os ponteiros girando.' },
    { id: 'VHS09', title: 'Fita 09 — Quadro [Parte 1]', text: 'Atrás da parede tem uma sala só de cobre. Para estabilizar o Quadro de Força, o PRIMEIRO disjuntor é o número TRÊS (3).' },
    { id: 'VHS10', title: 'Fita 10 — Quadro [Parte 2]', text: 'Depois do três, nunca puxe o dois. O SEGUNDO disjuntor da sequência correta é o número UM (1).' },
    { id: 'VHS11', title: 'Fita 11 — Quadro [Parte 3]', text: 'A pressão sobe rápido. O TERCEIRO disjuntor é o número QUATRO (4). Vai soltar faísca azul, continua.' },
    { id: 'VHS12', title: 'Fita 12 — Quadro [Parte 4]', text: 'E por fim, o ÚLTIMO disjuntor é o número DOIS (2). Sequência completa: 3 → 1 → 4 → 2. Boa sorte, Benjamim.' }
  ];

  const NOTES = [
    { id: 'N01', title: 'Bilhete rasgado', text: 'sem terra, sem volta' },
    { id: 'N02', title: 'Etiqueta da Tomada-Mãe', text: 'MÁXIMO 1.270 W — NÃO LIGUE EXTENSÃO EM EXTENSÃO.' },
    { id: 'N03', title: 'Aviso de segurança', text: 'Pino grosso (20 A) só entra na tomada vermelha. Adaptador derrete rápido.' },
    { id: 'N04', title: 'Receita da Dona Neusa', text: 'Duas colheres de café forte, meia xícara de calma. Não pise no carpete molhado.' },
    { id: 'N05', title: 'Recado do Velho Terra', text: 'Siga o fio verde e amarelo no chão. Ele nunca mente.' },
    { id: 'N06', title: 'Post-it na Lan House', text: 'Só o PC 14 continua ligado. Os outros repetem ontem.' },
    { id: 'N07', title: 'Senha amassada', text: 'Aguarde sua senha. Não fure a fila. O guichê não esquece.' },
    { id: 'N08', title: 'Placa do Condomínio', text: 'APAGUE A LUZ AO SAIR. O SÍNDICO VERÁ.' },
    { id: 'N09', title: 'Nota da Subestação', text: 'Se o disco do relógio de luz disparar, não olhe para trás.' },
    { id: 'N10', title: 'Etiqueta de fita VHS', text: 'NÃO REPRODUZIR EM 220 V.' },
    { id: 'N11', title: 'Rabisco de giz', text: 'A parede que parece tomada também pisca.' },
    { id: 'N12', title: 'Lista do Camelô', text: 'Compro fotos nítidas de qualquer coisa que não devia estar aqui.' },
    { id: 'N13', title: 'Ordem cancelada', text: 'Extensão na extensão chegou a 100%. Ramo 4 carbonizado.' },
    { id: 'N14', title: 'Aviso do Porteiro', text: 'O botão vermelho puxa você de volta, mas não salva o que ficou no bolso.' },
    { id: 'N15', title: 'Caderno do Técnico', text: 'Se chegar ao Quadro de Força, lembre da ordem: as fitas guardam o número.' }
  ];

  const ITEM_MAP = {};
  ITEMS.forEach(it => { ITEM_MAP[it.id] = it; });
  const WORLD_MAP = {};
  WORLDS.forEach(w => { WORLD_MAP[w.id] = w; });
  const ENTITY_MAP = {};
  ENTITIES.forEach(e => { ENTITY_MAP[e.id] = e; });

  window.BJ_DATA = {
    worlds: WORLDS,
    entities: ENTITIES,
    characters: CHARACTERS,
    variants: VARIANTS,
    distances: DISTANCES,
    items: ITEMS,
    upgrades: UPGRADES,
    orders: ORDERS,
    tapes: TAPES,
    notes: NOTES,
    itemById: ITEM_MAP,
    worldById: WORLD_MAP,
    entityById: ENTITY_MAP
  };
})();
