# NUVEM

Jogo 3D PWA de sobrevivência zumbi feito para rodar direto no navegador, sem instalador. É um protótipo original inspirado em ideias do gênero survival: mundo aberto, saque, crafting, construção de base, ciclos de dia/noite, fome, sede, estamina, combate corpo a corpo e hordas.

## Como jogar

```bash
npm start
# abra http://localhost:4173
```

Também funciona servindo a pasta com qualquer servidor estático.

## Controles

- **WASD**: mover
- **Mouse**: câmera/mira com pointer lock
- **Shift**: correr
- **Botão esquerdo**: atacar ou posicionar construção
- **E**: saquear/interagir
- **I**: inventário e crafting
- **B**: modo construção
- **1/2/3**: selecionar bastão, machado ou kit médico

## Funcionalidades implementadas

- PWA com `manifest.webmanifest`, ícone e service worker.
- Renderização 3D/pseudo-3D no Canvas, sem dependência externa/CDN.
- Mundo explorável com casas, carros, estradas, árvores e loot.
- Zumbis com patrulha, perseguição, ataque e dificuldade maior à noite.
- Sobrevivência: vida, fome, sede, estamina e clima.
- Crafting: bastão reforçado, machado, kit médico, parede e fogueira.
- Construção: paredes/fogueiras posicionáveis no mundo.
- Save automático em `localStorage`.

> Observação: este projeto não copia assets, nomes, código ou mapas de jogos comerciais. A proposta é um survival zumbi original para web/PWA.
