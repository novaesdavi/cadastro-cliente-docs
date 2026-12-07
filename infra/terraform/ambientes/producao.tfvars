# Valores de exemplo: preencha antes do plano. Nenhum segredo aqui.
ambiente            = "producao"
certificado_acm_arn = "arn:aws:acm:sa-east-1:000000000000:certificate/PREENCHER"
origem_publica      = "https://producao.PREENCHER.example"
imagem_negocio      = "cadastro-producao/negocio:PREENCHER-COMMIT"
imagem_interfaces   = "cadastro-producao/interfaces:PREENCHER-COMMIT"
imagem_operacao     = "cadastro-producao/operacao:PREENCHER-COMMIT"
# 0 na primeira vez; 1 depois do preparo do banco, das migrações e do tópico.
tarefas_do_negocio     = 0
tarefas_das_interfaces = 0
# Para o teste de carga, homologação usa o mesmo dimensionamento de produção.
