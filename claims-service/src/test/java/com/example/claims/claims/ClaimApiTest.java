package com.example.claims.claims;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.claims.claims.domain.AppUser;
import com.example.claims.claims.repository.UserRepository;
import com.example.claims.claims.security.TokenService;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Full-stack web tests against the seeded database (Testcontainers Postgres). */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class ClaimApiTest {

    private static final String SG_SUBMITTED_CLAIM = "30000000-0000-0000-0000-000000000001";

    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired TokenService tokens;
    @Autowired JwtEncoder encoder;
    @Autowired JsonMapper json;

    private String tokenOf(String email) {
        AppUser user = users.findByEmailIgnoreCase(email).orElseThrow();
        return "Bearer " + tokens.issue(user).token();
    }

    /** A token for a claimant who exists only in the JWT, standing in for "another claimant". */
    private String strangerClaimantToken() {
        JwtClaimsSet claims = JwtClaimsSet.builder().subject(UUID.randomUUID().toString()).claim("role", "CLAIMANT")
                .issuedAt(java.time.Instant.now()).expiresAt(java.time.Instant.now().plusSeconds(600)).build();
        return "Bearer " + encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }

    private ResultActions postJson(String path, String token, String body) throws Exception {
        return mvc.perform(post(path).header("Authorization", token).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    @Test
    void unauthenticatedCallIs401ProblemJson() throws Exception {
        mvc.perform(get("/api/v1/claims"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.title").value("Unauthorized"));
    }

    @Test
    void claimantCannotSeeAnotherClaimantsClaimAndGets404() throws Exception {
        mvc.perform(get("/api/v1/claims/" + SG_SUBMITTED_CLAIM).header("Authorization", strangerClaimantToken()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/claims/" + SG_SUBMITTED_CLAIM).header("Authorization", tokenOf("kenneth.hk@example.com")))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/claims/" + SG_SUBMITTED_CLAIM).header("Authorization", tokenOf("alex.claimant@example.com")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.claimedAmount").value("4200.00"));
    }

    @Test
    void listIsScopedToCallerAndMoneyIsAString() throws Exception {
        mvc.perform(get("/api/v1/claims").header("Authorization", strangerClaimantToken()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(get("/api/v1/claims?market=HK").header("Authorization", tokenOf("priya.sg@example.com")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test
    void wrongRoleIs403() throws Exception {
        postJson("/api/v1/claims/" + SG_SUBMITTED_CLAIM + "/approve", tokenOf("alex.claimant@example.com"), "{\"expectedVersion\":0}")
                .andExpect(status().isForbidden());
    }

    @Test
    void staleExpectedVersionIs409() throws Exception {
        postJson("/api/v1/claims/" + SG_SUBMITTED_CLAIM + "/assign", tokenOf("priya.sg@example.com"), "{\"expectedVersion\":99}")
                .andExpect(status().isConflict());
    }

    @Test
    void approveWithoutReserveIs422() throws Exception {
        String alex = tokenOf("alex.claimant@example.com");
        String priya = tokenOf("priya.sg@example.com");
        String yesterday = LocalDate.now(ZoneOffset.UTC).minusDays(1).toString();
        String created = postJson("/api/v1/claims", alex, """
                {"policyNumber":"POL-SG-M-1001","type":"MOTOR","incidentDate":"%s","incidentLocation":"Orchard Rd",
                 "description":"Minor bumper damage in a carpark","claimedAmount":"900.00"}""".formatted(yesterday))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        JsonNode claim = json.readTree(created);
        String id = claim.get("id").asString();

        postJson("/api/v1/claims/" + id + "/assign", priya, "{\"expectedVersion\":" + claim.get("version").asLong() + "}")
                .andExpect(status().isOk());
        postJson("/api/v1/claims/" + id + "/approve", priya, "{\"expectedVersion\":1}")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.detail").value("A reserve must be set before the claim can be approved"));
    }

    @Test
    void createValidationReturns400WithFieldErrors() throws Exception {
        postJson("/api/v1/claims", tokenOf("alex.claimant@example.com"), """
                {"policyNumber":"POL-SG-M-1001","type":"MOTOR","incidentDate":"2999-01-01","incidentLocation":"x",
                 "description":"short","claimedAmount":"-5"}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.length()").value(3));
    }

    @Test
    void createOnExpiredPolicyIs422() throws Exception {
        postJson("/api/v1/claims", tokenOf("alex.claimant@example.com"), """
                {"policyNumber":"POL-HK-P-2002","type":"PROPERTY","incidentDate":"2025-01-10","incidentLocation":"Kowloon",
                 "description":"Water damage to the flat","claimedAmount":"1000.00"}""")
                .andExpect(status().isUnprocessableContent());
    }
}
