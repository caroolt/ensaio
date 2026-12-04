# Ensaio

Teleprompter web para gravar vídeos verticais em 9:16 com câmera e microfone. O roteiro rola sobre a prévia da câmera e fica fora do arquivo exportado.

## Como usar

1. Cole o roteiro e ajuste a velocidade e a posição.
2. Ative a câmera e permita o acesso ao microfone. Arraste a alça do texto para ajustar a posição.
3. Grave, revise e salve o vídeo no celular.

Abra a página por HTTPS para usar a câmera no celular. Para testar no computador, rode `python3 -m http.server 3000` na pasta do projeto e abra `http://localhost:3000`.

A gravação fica no navegador até você salvar o arquivo. O roteiro e as preferências são armazenados localmente. O formato do vídeo depende do navegador.
