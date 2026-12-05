# Como o Small Magic é feito

Guia técnico da base deste repositório: movimentação, mecânicas, feitiços e VFX, com os arquivos e linhas onde
cada coisa mora. Serve de mapa para construirmos o nosso próprio sandbox em cima dela.

## Origem e licença

- Base: **Small Magic v2.2.1**, de Patch (`git.patch.gg/blendi/small-magic`, tag `v2.2.1`, commit `5a8fc4b`),
  sob **licença MIT** (`LICENSE`). O aviso de copyright tem de continuar no repositório.
- A partir da v2.3.0 o upstream passou para a "Patch licence", que proíbe tirar a obra do Patch. **Nada das versões
  novas (nem do build publicado em patch.gg) foi copiado para cá**, e não deve ser. O que existe lá e não existe
  aqui (por exemplo `domain.js`, `zenith.js`, `doom.js`, `gather.js`, `book.js`, o Mahoraga, modelos `.bin`) teremos
  de escrever nós mesmos.
- Não vêm no repositório, por licença de terceiros (`MISSING_ASSETS.md`): o mago do Mixamo (sem ele não há duelo,
  só o sandbox) e 68 gravações de som da Sonniss.
- Terceiros incluídos: three.js 0.186.1 (MIT), three-avbd (MIT, em `vendor/`), passos de Kenney (CC0), três músicas
  de Kevin MacLeod (CC BY 4.0, crédito obrigatório em `public/CREDITS.md`).

## Rodar

```sh
npm install
npm run build
npm run serve      # http://127.0.0.1:5550/?sandbox
```

Flags úteis na URL: `?sandbox`, `?first` (primeira pessoa), `?colossus` (décimo feitiço, inacabado), `?noruin`
(sem destruição), `?nosound`, `?capture` (relógio manual: `window.lab.step(dt, n)`). O objeto `window.lab` expõe
tudo (`lab.spells.select(i)`, `lab.spells.press()`, `lab.walker`, `lab.ruin`, `lab.reset()`), bom para testes.

## Visão geral da arquitetura

| Camada | Tecnologia | Arquivos |
| --- | --- | --- |
| Render | three.js `WebGLRenderer`, materiais GLSL escritos à mão (não usa TSL nem WebGPURenderer) | `main.js`, `page.js`, `paint.js`, `air.js` |
| Física de destruição | WebGPU **compute** num device separado (solver AVBD) | `ruin.js`, `physics/`, `vendor/three-avbd` |
| Mundo | heightfield analítico + texturas de estado | `meadow/world.js`, `grass.js`, `structures.js` |
| Feitiços | um módulo por feitiço grande, orquestrados por `spells.js` | `spells.js`, `blast.js`, `hole.js`, `twister.js`, `cleave.js`, `time.js`, `giant.js` |
| Partículas e fogo | simulação em CPU, desenho instanciado | `fx.js`, `fire.js`, `flames.js`, `billows.js` |
| Som | sintetizado em código (WebAudio) | `sound.js` |

Sem WebGPU o jogo ainda abre, mas sem construções (`ruin.js:39`).

**A ideia central: um barramento de uniforms.** `createAir()` (`air.js:23`) cria um único objeto de uniforms que
todos os materiais compartilham por referência. Os feitiços não "falam" com a grama, as árvores ou o fogo; eles
escrevem nesses uniforms e cada shader reage sozinho:

| Uniform | Efeito |
| --- | --- |
| `uNow` | o relógio único; pode ser parado ou andar para trás |
| `uPush[4]` | empurra ou puxa a grama (slot 0 é o jogador) |
| `uGust`, `uShock`, `uTwist`, `uHole` | rajada, anel de choque, redemoinho, sucção do buraco negro |
| `uSeal`, `uSealCol`, `uSealSides` | o círculo de runas no chão |
| `uLamp[4]` | quatro "lâmpadas" pontuais (não há luzes do three.js nos feitiços) |
| `tState` (256², células de 1 m) | r queimado, g congelado, b queimando, a crescido |
| `tHeight`, `tKind` (512², 0,5 m) | altura/escavação e tipo de solo (caminho, margem, flores, grama) |

**O laço do frame** (`tick`, `main.js:258`): cada feitiço expõe saídas de leitura (`pace`, `shake`, `fov`, `dark`,
`white`, `ink`). O laço multiplica todos os `pace` para obter a escala de tempo do mundo (`main.js:263`), soma
`fov` e `shake` na câmera (`:265`, `:312`) e entrega `dark`/`white`/`ink` ao pós-processamento (`:345-349`).
O `dt` é limitado a 1/20 s.

## Movimentação

Tudo em `player.js` (classe `Walker`, 105 linhas), `input.js` e `gustOn` em `main.js:225`.

- **Entrada** (`input.js:43`): teclado, mouse e gamepad viram um estado simples por frame
  (`move`, `look`, `jump`, `jumpHeld`, `sprint`, `dash`...). Sensibilidade do mouse 0,0022 rad/pixel; zona morta do
  analógico 0,15.
- **Andar e correr** (`player.js:45-49`): velocidade alvo 4,2 m/s (andar) ou 6,6 m/s (Shift segurado). A
  velocidade persegue o alvo com suavização exponencial, `k = 1 - exp(-dt * 11)` no chão e `2,5` no ar, o que dá
  arranque rápido no chão e pouco controle aéreo.
- **Colisão** (`:51-59`): não usa a física. O jogador é um ponto com raio 0,32 m empurrado para fora de círculos
  (troncos, pedras), de `world.blockers` (peças de construção ainda de pé, via `ruin.block`) e da borda circular
  do mapa. A altura vem de `world.ground(x, z)`.
- **Pulo, sandbox** (`:62-69`): impulso 4,6 m/s, gravidade 12,5 m/s².
- **Pulo, duelo** (`:70-86`, constantes em `duel.js:49`): impulso 6,4, pulo duplo 6,0, gravidade 17 subindo e 24
  caindo, altura variável (soltar o botão multiplica a gravidade por 2,4) e buffer de pulo de 0,12 s.
- **Dash** (`main.js:222-257`, `RULES.dash` em `duel.js:46`): 7,5 m em 0,5 s, recarga 1,8 s. A velocidade segue
  `(dist / T) * 3 * (t/T)²`, então começa rápido e desacelera. Com pulo segurado vai para cima (5,4 m). Durante o
  dash o jogador não cai (`hang`) e ao terminar herda 6 m/s (`carry`), o que alonga um pulo dado logo depois. O
  FOV abre até +9° e, em terceira pessoa, a câmera fica para trás por 0,7 s e alcança depois.
- **Câmera** (`player.js:93`, `main.js:297-314`): primeira pessoa com balanço de passo (`sin(passada * 3,4) *
  0,028`) e mergulho na aterrissagem. Terceira pessoa: 3,3 m atrás e 0,62 m à direita, nunca abaixo do chão. O
  tremor é a soma de senos de frequências diferentes multiplicada pela soma dos `shake` dos feitiços.
- **Cajado em primeira pessoa** (`staff.js:284-317`): cena e câmera próprias (50°), com a projeção espremida no 1%
  mais próximo da profundidade para nunca atravessar o mundo. Segue a cabeça com atraso de mola e recua no disparo.

## Os feitiços

Lista em `spells.js:19-30`. Mira: `world.aim(olho, direção, 70)`, substituída por `ruin.ray` se houver um bloco
mais perto. Carga dos feitiços arremessados: 0,25 s mortos e depois 1,1 s até o máximo (`spells.js:124`).

| Tecla | Feitiço | Entrada | Onde |
| --- | --- | --- | --- |
| 1 | Fogo | segurar carrega, soltar arremessa | `spells.js:55-82`, `fire.js` |
| 2 | Gelo | segurar derrama | `spells.js:219-247` |
| 3 | Vento | segurar carrega, soltar arremessa | `spells.js:95-101`, `:321-341` |
| 4 | Crescimento | segurar derrama | `spells.js:254-284` |
| 5 | Explosão | segurar 2,8 s até disparar sozinha | `blast.js`, `billows.js` |
| 6 | Singularidade | segurar mantém aberta, soltar detona | `hole.js` |
| 7 | Tornado | segurar invoca e guia | `twister.js` |
| 8 | Tempo | toque para o tempo; segurar rebobina | `time.js` |
| 9 | Cleave | clique para o tempo, arrasta uma linha, solta | `cleave.js` |
| 0 | Colosso (só com `?colossus`) | segurar ergue, soltar golpeia | `giant.js` |

### 1. Fogo
- **Mecânica**: projétil balístico, velocidade `36 - 12*carga`, gravidade 3,2, recarga 0,25 s. Estoura no chão,
  numa copa, num bloco (`ruin.touches`) ou após 4 s.
- **VFX**: não há malha; é só partícula. Em voo, 130 a 280 chamas por segundo, uma faísca esticada como núcleo e
  um brilho, com a lâmpada 0 acompanhando. No impacto: 70-220 chamas, 40-130 brasas, fumaça, clarão de lâmpada e
  empurrão na grama.
- **Mundo**: `ruin.blast(p, 1.7 + 2.1*carga, 1 + 0.9*carga)`, derrete gelo, `fire.ignite(...)`, incendeia árvores.
- **Propagação do fogo** (`fire.js`): autômato celular em CPU na grade de 1 m, passo fixo de 0,05 s. Cada célula
  tem calor e combustível, e acende as 8 vizinhas com probabilidade enviesada pelo vento.

### 2. Gelo
- **Mecânica**: alcance 17 m; o raio cresce com o tempo segurado, `1.2 + 4.3*(1 - exp(-t*0.55))`.
- **VFX**: jato de 200 partículas/s (faíscas, motes, brilhos, névoa), o feixe compartilhado (`beam.js`) em azul, e
  névoa rasteira no alvo.
- **Mundo**: `world.mark(x, z, raio, 1, ...)` escreve o canal de gelo; `fire.quench` apaga fogo; árvores congelam.

### 3. Vento
- **Mecânica**: rajada que corre pelo chão a 22 m/s, por 1,1 a 1,9 s, com meia-largura de 4,5 a 9 m.
- **VFX**: riscos de vento, poeira, grama arrancada e folhas; a própria grama dobra via `uGust`.
- **Mundo**: `ruin.push` (impulso nas peças), `ruin.gust` (derruba árvores), `fire.fan` (espalha o fogo).

### 4. Crescimento
- **VFX**: jato em arco resolvido para cair no alvo, pétalas em cinco cores, feixe verde-dourado curvo.
- **Mundo**: `fire.regrow`, `world.mark(..., 3, ...)` (grama mais alta), cura queimado e gelo.

### 5. Explosão
- **Fases** (`blast.js:22`): `gather` (2,8 s) → `fall` (0,25 s) → `boom` (16 s). Soltar antes cancela.
- **Carga**: seis discos de runas empilhados de 3,5 a 27 m de altura, escritos um a um; uma parede cilíndrica de
  glifos; um pilar de luz; faíscas sugadas para o topo; a grama puxada para dentro; a tela escurecendo em vermelho.
- **Impacto**: por 0,14 s reais o mundo roda a 4% da velocidade com um quadro "nanquim" preto e branco (e seu
  inverso). Depois vêm o tremor, o anel de choque e a luz.
- **A bola de fogo** são duas coisas sobrepostas:
  1. um **volume por raymarching** num cartão voltado à câmera (36 passos numa esfera, densidade em forma de
     cogumelo, rampa de cor em degraus duros; `blast.js:79-146`);
  2. as **`billows`**: 84 esferas instanciadas opacas, deslocadas por ruído que gira (parecem rolar), que esfriam
     de branco para crosta rachada e fumaça e se dissolvem por limiar de ruído (`billows.js`).
- **Mundo**: `world.dig(x, z, 7.2, 2.7)` (cratera), `ruin.blast(C, 17, 3.4)`, `ruin.heave` (torrões),
  `fire.scorch`; as árvores são atingidas quando o anel as alcança.

### 6. Singularidade
- **Fases**: `open` (até 11 s) → `shut` (0,55 s) → `burst` (2,2 s). Cresce enquanto segurada.
- **VFX**: a esfera preta e a **lente gravitacional são feitas no pós-processamento** (`post.hole`, `page.js`),
  distorcendo as UVs da cena. Em volta, um disco de acreção (anel com rotação diferencial `1/r^1.5`, rampa de
  violeta a branco) e uma faixa de runas. O FOV abre e a tela escurece em violeta.
- **Sucção**: `fx.attract` puxa em espiral **todas** as partículas do mundo; `ruin.orbit` arranca blocos e os põe
  em órbita. Os blocos em órbita saem da física e são animados cinematicamente (empurrá-los a cada passo fazia o
  solver divergir; `ruin.js:852`).
- **Detonação**: `ruin.fling(C, 19)` devolve os blocos à física com velocidade.

### 7. Tornado
- **Fases**: `gather` (1,15 s) → `slam` (0,3 s) → `live` (guiável, até 20 s) → `lift` (1,5 s). Persegue a mira a
  até 7,5 m/s.
- **VFX**: o funil é outro **raymarching** (até 72 passos num cilindro, eixo que se curva, densidade amostrada em
  coordenadas torcidas). Há uma tampa de nuvens de 95 m, três anéis de runas e um raio procedural.
- **Reage ao que toca**: sobre fogo vira coluna de fogo e sai incendiando; sobre gelo fica branco e congela; sobre
  água vira tromba.
- **Mundo**: `ruin.twist(...)` captura blocos, `fire.fan`, árvores sacodem e perdem folhas.

### 8. Tempo
- **Parar**: `time.pace` vai a 0, e como todo sistema recebe `dt * pace`, tudo congela; o relógio `uNow` dos
  shaders para junto. O jogador é a exceção e continua andando.
- **Gravar** (`time.js:42`): um log de deltas a 30 entradas/s, só do que mudou: poses das peças (antes e depois),
  árvores, contagem de soldas quebradas, células de `tState` e do fogo, e a profundidade da pilha de desfazer do
  terreno. Limite de 140 MB.
- **Rebobinar**: desfaz entradas de trás para frente e interpola as poses direto nos arrays de `ruin`, sem rodar a
  física. As partículas recebem `dt` negativo e as mortas ressuscitam de uma lista (`fx.js:128`).
- **Soltar** (`time.js:144`): reconstrói as velocidades a partir do último delta e resolda o que tinha quebrado.

### 9. Cleave
- **Fases**: `aim` → `draw` → `strike`. Na mira o tempo cai para 5% e o mouse move um pincel em vez da câmera.
- **O corte** é um plano que passa pelo olho e pelas duas pontas do traço (`cleave.js:198`).
- **VFX**: uma fita de 64 segmentos reconstruída em CPU a cada frame, e uma coreografia em quadros de 1/30 s
  (escrita, dois tons índigo e dourado, clarão, escuro, clarão). Os quadros estilizados, a "rachadura" da imagem
  ao longo da linha e a detecção de bordas são do pós (`post.cleave`, `page.js:249-336`).
- **Mundo**: `ruin.cleave(...)` corta toda solda que cruza o plano. As metades cortadas são **só visuais**: o corpo
  físico continua uma caixa inteira e o shader descarta um lado por um plano de recorte (`ruin.js:99`).
  `world.gash` abre um sulco no chão e `world.cap` fatia o topo da colina, que desliza com a grama em cima.

## As técnicas novas deste sandbox (`src/void.js`)

Seis feitiços escritos do zero sobre a base, num módulo só. Nenhum código veio de outro jogo: usam as peças que
a base já tinha (`ruin.orbit`, `ruin.blast`, `world.dig`, `world.gash`, `fx.attract`) e dois efeitos novos no
pós-processamento (`page.js`): `post.warp` (três pontos que puxam ou empurram a imagem) e `post.crack` (o ar
quebrado como vidro, por células de Voronoi em espaço de tela).

| Tecla | Feitiço | Entrada | O que faz |
| --- | --- | --- | --- |
| 0 | Azul | segurar | Ponto escuro parado no ar que puxa blocos, árvores, grama e partículas; soltar implode e arremessa o que prendeu. Até 9 s. |
| Z | Azul Amplificado | segurar | O mesmo ponto, 30% maior, que segue a mira a 17 m/s e deixa um rastro escavado. Até 12 s. |
| X | Vermelho | segurar carrega, soltar dispara | Projétil reto a 72 m/s; no impacto repele tudo (`ruin.blast` de 9 a 20 m), abre cratera e derruba árvores. |
| C | Vermelho Amplificado | segurar carrega, soltar dispara | Vai até 18 a 60 m atravessando o que encontra, dá um pulso no ponto de retorno e volta à mão. |
| B | Roxo | segurar carrega, soltar dispara | Azul e vermelho se juntam à frente do cajado. Três níveis pelo tempo segurado (tabela abaixo). Clicar com um Roxo em voo o detona ali. |
| N | Quebra-Céu | segurar cria, andar abre, soltar quebra | O céu vira uma superfície sólida: uma ponta fica presa no ar, a outra no cajado, e andando ela se abre (até 42 m). Projéteis que entram são guardados (até 6, +35% cada). Ao soltar, o cajado golpeia a superfície: as rachaduras correm pela própria face dela por 0,17 s, ela estilhaça, e o impacto sai de uma vez para a frente (150 m/s, 14 a 42 m), arremessando o que estiver diante dela na direção do golpe. |
| G | Feixe | segurar congela a vista e desenha; soltar dispara | Ao apertar, o mundo para (3%), a vista trava e o alvo fica fixado no ponto da mira. Um ponto branco (cursor) segue o mouse e deixa um círculo a cada 0,125 s onde estiver (até 48; mão rápida espaça, mão lenta junta): dois anéis finos, marcas entre eles e estrela de seis pontas. Ao soltar, com 10 ou mais círculos, três quadros de impacto (tinta preto e branco; violeta com rachaduras negras; a cor voltando do centro com linhas de velocidade) e os círculos disparam um a um, cada feixe saindo reto, fazendo um gancho e indo ao alvo. Um toque sem desenhar só congela; o clique seguinte desenha. Botão direito cancela. |
| Y | Salva de Feixes | segurar multiplica, soltar dispara | A outra Zoltraak: os círculos não são pintados, abrem sozinhos numa nuvem à frente (12 em 1 s, 48 em 2 s) e disparam todos ao soltar. |
| J | Canhão | segurar carrega (até 1,4 s), soltar dispara | Um feixe grosso (raio 0,8 a 1,7 m) que fica aberto 0,9 a 1,6 s e acompanha a mira. Apaga o que atravessa, derruba o que está ao lado e abre um sulco onde toca o chão. |
| K | Tiro Espiritual | segurar carrega, soltar dispara | Uma esfera com cauda a 125 m/s que explode no impacto (raio 6,5 a 15,5 m conforme a carga). Segurando 2,6 s vira o **Tiro Desesperado**: esfera de 2,3 m de raio que atravessa construções e explode com 27 m de raio. |
| L | Rajada Espiritual | toque | 16 projéteis pequenos em cone, cada um com uma explosão de 3,3 m. |
| U | Forma Demoníaca | toque liga/desliga | Enquanto ativa, Canhão, Tiro e Rajada ficam vermelhos, 60% mais fortes (raios ×1,26) e a Rajada dispara 26 projéteis. Tela com tom vermelho e brasas subindo em volta. |
| T | Lança de Zeus | segurar carrega, soltar arremessa; no ar, chove raios | Segurando, o céu escurece em azul e a lança (modelo feito no Blender, `assets/zeus-spear.blend`, exportado para `src/spear-mesh.js`) cresce no ar à direita do jogador, bem perto, apontada para o alvo (até 1,6 s). Conforme carrega, sete anéis escritos surgem um a um no eixo da lança: um no meio dela, quatro à frente (cada vez menores, em direção ao alvo) e dois atrás (maiores). Ao soltar, os anéis avançam, alargam e somem. Ao soltar, voa a 150 m/s girando. Onde cai: um leque de filamentos finos e curvos de luz, e um anel de runas se abre no chão por 0,85 s; então o raio desce do céu (coluna grossa e ondulada com duas mais finas), a tela clareia, relâmpagos correm pelo chão ramificando como raízes e fica uma cratera. Carga cheia: mais dois raios perto. Solta com os pés fora do chão: de 5 a 11 anéis são marcados em volta do ponto mirado e o céu acerta cada um. |
| I | Santuário | apertar invoca | Sem barreira: por 7 s tudo num raio de 30 m é cortado, repetidamente. O lugar vira outro: uma maré de borda em brasa sai de onde foi invocado e, por onde passa, o céu fica escuro com nuvens vermelhas, o chão vira água negra com reflexos vermelhos e tudo que está de pé vira silhueta verde-azulada (passe final em `page.js`, refeito a partir da profundidade). Três grandes círculos escritos giram no ar, o ar se enche de cortes de luz e o chão é riscado. No fim: um quadro de impacto vermelho sobre preto, a explosão que abre crateras, e o domínio se parte em estilhaços triangulares de borda acesa que somem deixando o dia de volta. Recarga de 9,5 s. |
| Q | Vazio Infinito | apertar invoca | O domínio do Gojo, que não fere: por ~6 s o mundo inteiro fica parado (ritmo 0,02) e só você anda. Chega pelo próprio ambiente: o domínio se espalha pelo chão como tinta jogada (borda irregular, com pontas e respingos), e no céu passam linhas finas vermelhas, azuis e roxas em direção ao olho, muitas na chegada e poucas depois. Grandes manchas de tinta branca ficam no céu e no chão. O lugar vira espaço negro com estrelas e nuvens azul-violeta, um grande olho no céu (anel de luz branca em volta de um centro negro, com uma lâmina de luz atravessada) para onde você olhava, chão de espelho negro com ondas de luz. Recarga de 9 s. |
| E | Aposta Ociosa | apertar gira | O domínio do Hakari: um salão de pachinko claro, com lâmpadas rosa e verdes e portas de trem no horizonte. Três rodas de 1 a 7 param uma a uma; duas iguais é REACH (a terceira demora); três iguais é JACKPOT: por 41 s nenhuma magia tem recarga, as cargas enchem 2× mais rápido, toda explosão tem alcance ×1,4 e força ×1,6 e você anda 1,3× mais rápido. Cada giro sorteia um de quatro jogos, que muda o cenário e a chance: Cartão de Transporte (catracas, +0), Disputa de Assento (vagão com janelas e alças, +5 %), Emergência no Banheiro (azulejos e portas amarelas, +10 %), Último Trem de Sexta (noite, cidade e trem aceso, +20 %). Chance de 30 %, +15 % a cada derrota seguida (até 90 %), 75 % no giro logo depois de um jackpot. |
| — | Colisão de Domínios | abrir um domínio com outro aberto | Os dois dividem o lugar por um muro de luz que passa por você: cada lado mostra o cenário do seu domínio. O primeiro empurra sozinho; o segundo ganha terreno a cada aperto da sua tecla. Em até 4,5 s, ou quando um lado recua 16 m, o perdedor quebra e o vencedor toma tudo. |
| 0 depois X | Roxo: Fusão | Azul solto no ar + Vermelho lançado nele | O Azul agora fica 4,5 s no ar depois de solto. Se o Vermelho o atinge, os dois viram uma explosão roxa 2,3× maior que a do Roxo 200%, que apaga tudo num raio de até 39 m. |

Níveis do Roxo (`TIERS`, `void.js`):

| Tempo segurado | Nome no HUD | Raio | Velocidade | Alcance | Fim |
| --- | --- | --- | --- | --- | --- |
| até 0,95 s | Roxo: massa imaginária | 0,4 m | 115 m/s | 95 m | some |
| 0,95 a 3,4 s | Roxo | 1,6 m | 62 m/s | 150 m | some |
| 3,4 s ou mais | Roxo 200% | 3,3 m | 44 m/s | 210 m | explode: cratera de 9,5 m, `ruin.blast` de 24 m, quadro de nanquim e 0,14 s de tempo quase parado |

Como é montado:

- **Orbes**: uma esfera com um shader só (`ball`, `void.js`): núcleo escuro ou claro, borda dura por fresnel e
  riscos de ruído que giram. Azul, vermelho e roxo são o mesmo material com cores diferentes.
- **Saídas para o laço**: o módulo segue o contrato dos outros (`pace`, `shake`, `fov`, `dark`, `white`, `ink`,
  `light`) e ainda expõe `warps`, `crack`, `ring`, `charge` e `label` (o nome do nível do Roxo no HUD).
- **Entrada**: `spells.js` chama `vd.aim(...)` todo frame e `vd.cast(key, down, dt)` quando o feitiço na mão tem
  `own: true`. Trocar de feitiço chama `vd.drop()`; o que já está em voo continua.
- **Roxo apaga**: `ruin.erase(p, r)` solta as soldas das peças dentro do raio e as estaciona fixas fora do mundo; o que se apoiava nelas cai. R (reset) devolve tudo.
- **Auras do Azul e do Vermelho**: um billboard com shader procedural (`halo` em `void.js`): braços em espiral logarítmica puxando para dentro no Azul, raios de ruído correndo para fora e um anel quente no Vermelho. Não há arquivos de textura.
- **Lençol do Quebra-Céu**: um plano de 56×18 segmentos cujo vertex shader posiciona cada vértice entre o
  cajado e a âncora, com dobras feitas de três senos e normal por diferenças finitas. Ele refrata a cena de
  verdade: `page.js` desenha o mundo, copia a imagem para um alvo de meia resolução (`back`), e só então
  desenha o lençol (numa cena própria, `vd.glass`) amostrando essa cópia com as UVs de tela deslocadas pela
  normal, com vermelho e azul separados. Por cima vai um reflexo falso de grama e céu, mais forte nas bordas (fresnel).
- **Rachaduras**: `crackAt` gera tiras 3D (`InstancedMesh` de dois quads cruzados, aditivo, 3 a 5 cm de
  largura): 9 raios tortos por centro, ligados entre si como teia, a cada ~5 m ao longo de onde o lençol estava.
- **Feixe**: dois `InstancedMesh` (até 48 cada): os círculos (anel duplo e estrela desenhados por SDF no shader)
  e os feixes (dois quads cruzados esticados do círculo ao alvo).
- **Absorção**: `vd.absorb(p, peso)` diz se o ponto `p` está dentro do lençol e, se estiver, guarda o projétil.
  Hoje só a bola de Fogo chama isso (`spells.js`); projéteis de inimigos devem chamar o mesmo gancho a cada frame.
- **HUD**: os medalhões são os emblemas em SVG de `hud.js` (não há pintura para eles ainda).

Limites atuais: o feitiço do Tempo não rebobina estes seis (falta `memory()`/`recall()`); o Roxo arremessa os
blocos para fora do caminho em vez de apagá-los, porque `ruin.js` não tem remoção de peças; não há som próprio.

## Sistemas de VFX compartilhados

- **Partículas** (`fx.js`): três pools em CPU (`light` 9000, `soft` 5000, `gale` 7000), cada um uma única malha de
  quads instanciados. Um só ponto de entrada, `fx.spawn({ kind, x, y, z, vx, vy, vz, life, size, colour, ... })`.
  Oito "kinds" desenhados no mesmo fragment shader: chama, faísca, fumaça, mote, folha, risco de vento, brilho,
  runa. Blend pré-multiplicado, de modo que alfa 0 soma (luz) e alfa > 0 cobre (fumaça).
- **Rampa de fogo** (`flames.js:15`): `fireCol(hot)` vai de vermelho escuro a branco quente com ganho HDR. É usada
  por chamas, explosão e tornado em chamas.
- **Círculos de runas** (`sigil.js`): uma única função GLSL, `sigil(c, sides, turn, written, px)`, feita de campos
  de distância analíticos: anéis, marcas, glifos de um atlas 8×4, um polígono de N lados e uma estrela, com partes
  girando em sentidos opostos. `written` de 0 a 1 "escreve" o círculo por ângulo. Cada feitiço tem seu número de
  lados.
- **Feixe** (`beam.js`): fita de 32 segmentos voltada à câmera, aditiva, com dois fluxos de ruído enrolados.
- **Volumes**: cartão voltado à câmera mais raymarching num limite analítico (bola de fogo, funil).
- **Corpos "pintados"**: malhas opacas instanciadas com `alphaToCoverage`, dissolução por `discard` de ruído e três
  tons chapados.
- **Brilho**: cores HDR acima de 1 que o pós transforma em bloom.
- **Aquecimento de shader**: cada efeito tem um `warm()` que o desenha minúsculo por três frames, para não
  engasgar na primeira conjuração.

## Destruição

- **Autoria** (`structures.js`, `physics/builder.ts`): toda peça é uma caixa orientada; não há malha fraturada.
  Quatro construções (torre, casa, moinho, abadia) somam cerca de 4.100 peças. `autoWeld()` cria uma solda em cada
  contato face a face.
- **Resistência medida, não escrita** (`physics/structure.ts:155-219`): a estrutura assenta por 90 passos com
  soldas inquebráveis, lê-se a carga de cada junta e a resistência vira `margem × carga`. Por isso o colapso segue
  os caminhos de carga: tirar um pilar sobrecarrega o vizinho.
- **Solver** (`vendor/three-avbd`): Augmented Vertex Block Descent em WGSL compute, 60 Hz, 12 iterações. As quebras
  são decididas na GPU e chegam ao JS por leitura assíncrona.
- **Sono por "companhia"** (`ruin.js:394-443`): peças ligadas por soldas formam grupos; grupos parados ficam fixos
  e só acordam quando algo chega perto. Medido no código: de 4,5 ms para 1,7 ms por frame.
- **Desenho**: um único `InstancedMesh` de caixas com shader procedural por material; só o intervalo de instâncias
  que se moveu é reenviado.
- **Árvores** não são simuladas: seguem uma máquina de estados (`de pé → caindo → deitada → toras`).
- **API para feitiços**: `blast`, `push`, `gust`, `orbit`, `fling`, `twist`, `cleave`, `heave`, `flatten`, `puff`,
  `ray`, `touches`, `block`.

## Mundo e visual

- **Terreno** (`meadow/world.js`): a altura é uma função analítica mais um mapa de escavação. A malha é um plano de
  512×512 deslocado no vertex shader pela textura `tHeight`, então cavar é só escrever na textura (`dig`, `gash`,
  `cap`), sem refazer geometria. Cada alteração empilha um registro de desfazer, usado pelo feitiço do tempo.
- **Grama** (`grass.js`): 300 mil lâminas perto, 420 mil longe e 110 mil flores. As lâminas não têm posição no
  mundo: cada uma tem uma vaga num ladrilho que se enrola em torno da câmera (`PLACE`, `grass.js:15`), e lê altura,
  tipo de solo e estado das texturas.
- **Visual pintado**: não é filtro. Não há Kuwahara nem contorno. Vem dos materiais: sol quente e céu azul, de modo
  que a sombra nunca fica cinza; faixas duras de `smoothstep` na luz; copas feitas de "pinceladas" instanciadas;
  rocha e madeira com Voronoi 3D.
- **Pós-processamento** (`page.js`): um único shader de tela cheia sobre um alvo half-float com MSAA 4× e mipmaps.
  Na ordem: distorções de UV (choque, lente, Cleave), raios de sol, bloom pelos níveis de mip, tinta de "doom",
  tone mapping, saturação, gama, quadro de nanquim e vinheta.
- **Sombras**: uma luz direcional com mapa de 4096², sem cascatas.

## Como estender: adicionar um feitiço

1. Crie `src/meufeitico.js` exportando `createX({ air, world, fx, fire, ruin, scene })` que devolve `begin`,
   `hold`/`release`, `update(dt, realDt, eye)` e as saídas `pace`, `shake`, `fov`, `dark`, `white`, além de
   `memory()`/`recall()` se quiser que o Tempo o rebobine. `hole.js` (248 linhas) é o melhor modelo.
2. Registre em `SPELLS` (`spells.js:19`) com cor, `pour` e `sides`, e trate a entrada em `spells.js`.
3. Instancie em `main.js` (perto da linha 174) e inclua suas saídas nas somas de `pace`, `fov`, `shake` e do pós.
4. Adicione o medalhão como `public/ui/<posição>.webp`; o HUD carrega pela posição na lista (`hud.js:75`) e tira o
   nome e a cor de `SPELLS`.
5. Para o som, uma deixa em `sound.js`.

Limites conhecidos da base: o log do Tempo indexa peças com `Uint16` (máximo 65.535); `world.cap` só funciona na
colina; o fogo não queima peças de construção; a física exige WebGPU.
