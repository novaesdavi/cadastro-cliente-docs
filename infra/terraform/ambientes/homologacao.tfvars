# Valores de exemplo: preencha antes do plano. Nenhum segredo aqui.
ambiente            = "homologacao"
certificado_acm_arn = "arn:aws:acm:sa-east-1:000000000000:certificate/PREENCHER"
origem_publica      = "https://homologacao.PREENCHER.example"
imagem_negocio      = "cadastro-homologacao/negocio:PREENCHER-COMMIT"
imagem_interfaces   = "cadastro-homologacao/interfaces:PREENCHER-COMMIT"
imagem_operacao     = "cadastro-homologacao/operacao:PREENCHER-COMMIT"
# 0 na primeira vez; 1 depois do preparo do banco, das migrações e do tópico.
tarefas_do_negocio     = 0
tarefas_das_interfaces = 0
# Para o teste de carga, homologação usa o mesmo dimensionamento de produção.
