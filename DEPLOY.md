# Deploy no Render (opção 1 selecionada)

## Arquivos criados
- `render.yaml` — configuração do serviço
- `Procfile` — comando de inicialização

## Passos para ter um link público

1. Acesse: https://render.com
2. Crie uma conta (ou faça login com GitHub)
3. Clique em **New +** > **Web Service**
4. Conecte o repositório: `pabloradamez10-byte/NUVEM`
5. Selecione a branch: `arena/019f9219-nuvem`
6. O Render vai detectar automaticamente o `render.yaml`
7. Confirme e clique em **Create Web Service**

O Render vai gerar um link tipo:
`https://nuvem-app.onrender.com`

Esse link ficará acessível publicamente após alguns segundos/minutos de build.
