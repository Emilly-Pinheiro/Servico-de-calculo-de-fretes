import Fastify from "fastify";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { CarrierProvider } from "./domain/carrier";
import { QuoteService } from "./domain/quote-service";
import { QuoteRouts } from "./routes/quotes";

export async function appBuild(carriers: CarrierProvider[]) {
    const app = Fastify();

    //Configuração da documentação da API - Swagger
    await app.register(swagger, {
        openapi: {
            info: {
                title: "Serviço Frete",
                description: "Serviço reutilizável de cálculo de frete com múltiplas transportadoras.",
                version: "1.0.0"
            },
        },
    });
    
    //Registro da interface swagger
    await app.register(swaggerUi, {
        routePrefix: "/docs",
    });

    //Conectando o app ao arquivo quotes
    await app.register(QuoteRouts(new QuoteService(carriers)))

    return app;
}