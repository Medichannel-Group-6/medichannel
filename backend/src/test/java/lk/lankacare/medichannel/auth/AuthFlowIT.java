package lk.lankacare.medichannel.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.concurrent.ThreadLocalRandom;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import lk.lankacare.medichannel.support.IntegrationTestBase;

/**
 * Runs against the local medichannel_test database. Not @Transactional: login and audit work
 * in their own transactions, so each test uses a fresh random email and NIC instead.
 */
@AutoConfigureMockMvc
class AuthFlowIT extends IntegrationTestBase {

    private static final String PASSWORD = "Lanka#2026";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void registerLoginAndMe() throws Exception {
        String email = randomEmail();
        register(email, randomNic())
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("CUSTOMER"))
                .andExpect(jsonPath("$.displayName").value("Kamala Perera"))
                .andExpect(jsonPath("$.mustChangePassword").value(false));

        String body = login(email, PASSWORD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.expiresAt").isNotEmpty())
                .andExpect(jsonPath("$.user.role").value("CUSTOMER"))
                .andReturn().getResponse().getContentAsString();
        String token = objectMapper.readTree(body).get("token").asText();

        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Kamala Perera"));

        mvc.perform(post("/api/auth/ws-ticket").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.expiresInSeconds").value(60));
    }

    @Test
    void duplicateEmailIsRejected() throws Exception {
        String email = randomEmail();
        register(email, randomNic()).andExpect(status().isCreated());

        register(email.toUpperCase(), randomNic())
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_TAKEN"));
    }

    @Test
    void duplicateNicIsRejected() throws Exception {
        String nic = randomNic();
        register(randomEmail(), nic).andExpect(status().isCreated());

        register(randomEmail(), nic)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("NIC_TAKEN"));
    }

    @Test
    void invalidFieldsReturnFieldErrors() throws Exception {
        String json = """
                {"fullName":"Al","nic":"123","dateOfBirth":"1990-01-01","gender":"FEMALE",
                 "phone":"0123","email":"not-an-email","address":"Kandy Road","password":"weak"}
                """;
        JsonNode body = objectMapper.readTree(mvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON).content(json))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
                .andReturn().getResponse().getContentAsString());

        assertThat(body.get("fieldErrors").findValuesAsText("field"))
                .contains("fullName", "nic", "phone", "email", "password");
    }

    @Test
    void fiveWrongPasswordsLockTheAccount() throws Exception {
        String email = randomEmail();
        register(email, randomNic()).andExpect(status().isCreated());

        for (int i = 0; i < 5; i++) {
            login(email, "Wrong#2026")
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
        }

        // Correct password while locked: still the same general 401.
        login(email, PASSWORD)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
    }

    @Test
    void unknownEmailGetsTheSameError() throws Exception {
        login(randomEmail(), PASSWORD)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
    }

    @Test
    void changePasswordThenLoginWithTheNewOne() throws Exception {
        String email = randomEmail();
        register(email, randomNic()).andExpect(status().isCreated());
        String token = objectMapper.readTree(login(email, PASSWORD)
                .andReturn().getResponse().getContentAsString()).get("token").asText();

        mvc.perform(post("/api/auth/change-password").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"Wrong#2026\",\"newPassword\":\"Galle@2027\"}"))
                .andExpect(status().isBadRequest());

        mvc.perform(post("/api/auth/change-password").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"" + PASSWORD + "\",\"newPassword\":\"Galle@2027\"}"))
                .andExpect(status().isNoContent());

        login(email, PASSWORD).andExpect(status().isUnauthorized());
        login(email, "Galle@2027").andExpect(status().isOk());
    }

    private ResultActions register(String email, String nic) throws Exception {
        String json = """
                {"fullName":"Kamala Perera","nic":"%s","dateOfBirth":"1990-04-21","gender":"FEMALE",
                 "phone":"0771234567","email":"%s","address":"12 Temple Road, Kandy","password":"%s"}
                """.formatted(nic, email, PASSWORD);
        return mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private ResultActions login(String email, String password) throws Exception {
        String json = "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password);
        return mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private static String randomEmail() {
        return "it-" + System.nanoTime() + "@example.test";
    }

    private static String randomNic() {
        return String.valueOf(ThreadLocalRandom.current().nextLong(100_000_000_000L, 999_999_999_999L));
    }
}
