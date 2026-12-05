package com.example.claims.claims.security;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Adds the bearer scheme so Swagger UI's Authorize button works (paste the token from /auth/login). */
@Configuration
class OpenApiConfig {

    private static final String SCHEME = "bearer-jwt";

    @Bean
    OpenAPI claimsOpenApi() {
        return new OpenAPI()
                .info(new Info().title("claims-service").version("v1"))
                .components(new Components().addSecuritySchemes(SCHEME,
                        new SecurityScheme().type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")))
                .addSecurityItem(new SecurityRequirement().addList(SCHEME));
    }
}
