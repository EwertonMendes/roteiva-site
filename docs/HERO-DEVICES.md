# Hero devices — v2

Modelos originais em GLB, sem marcas de terceiros. Gerados offline por malha explícita versionada; não são modelos obtidos do Blender nem ativos oficiais Apple. O runtime apenas importa as malhas, aplica as texturas e movimenta objetos/câmera. Fonte determinística: scripts/generate-hero-devices.mjs (executar somente quando alterar os assets, não durante a CI).

- notebook-hero-v2.glb: 580.764 bytes, 21.972 triângulos, 19 meshes agrupadas. Alumínio grafite acetinado, chanfros com normais, moldura/vidro, teclado com legendas, trackpad, portas, pés, dobradiça e webcam. Nodes Notebook_Body, Notebook_Lid e Notebook_Screen. Clips open_lid, turn_three_quarter, idle_float.
- tablet-hero-v2.glb: 108.844 bytes, 4.418 triângulos, 10 meshes. Corpo metálico fino, moldura, lente frontal, câmeras traseiras e controles. Nodes Tablet_Body e Tablet_Screen. Clips tilt_reveal e idle_float.

Ambos com coordenadas glTF, PBR metallic-roughness, UVs de tela e materiais nomeados. Telas recebem imagens locais mockadas via Three.js, usando flipY=false. O tablet tem layout de revisão em orientação retrato próprio, sem esticar a imagem desktop. A timeline controla a articulação e movimentos diretamente, sem autoplay dos clips, para permitir scroll reversível.

Iluminação IBL neutra via RoomEnvironment/PMREM e luzes de recorte; fallback direto quando necessário. Sem dependências extras, sem CDN externo de modelos, sem alterações ao Firebase ou DNS. O orçamento combinado dos assets é de 800 KiB na verificação da CI. A renderização física precisa ser validada visualmente em hardware real; não alegar fotorrealismo ou desempenho sem evidências.
