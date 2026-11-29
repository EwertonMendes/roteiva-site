# Dispositivos Tevy (CC0) — v1

Originais sem alterações, baixados e versionados na branch pelo runner a partir dos URLs fixos:
- https://tevy.dev/models/laptop/v1/lod0.glb e lod1.glb
- https://tevy.dev/models/tablet-computer/v1/lod0.glb e lod1.glb
Fonte: https://tevy.dev/models/laptop e https://tevy.dev/models/tablet-computer. Licença CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/). SHA-256 em SHA256SUMS e verificado na CI. Não são modelos Apple oficiais.

LOD0 desktop, LOD1 mobile. Arquivos originais self-hosted, Meshopt + KTX2 com transcodificador local da versão Three fixada pelo lockfile. O mesmo tablet é adaptado em runtime: remove-se o suporte de mesa, o corpo fica em paisagem e roda suavemente para retrato, usando UVs e mockups adequados a cada orientação. Sem necessidade de baixar um terceiro modelo diferente. A tampa do notebook usa o nó original lid, articulado pelo scroll. Mantém testes de separação física e projetada em ambos os LODs; os testes Node removem apenas texturas de uma cópia em memória para avaliar geometria, não substituem a homologação visual WebGL. Nenhuma mudança de infraestrutura.
