package lk.lankacare.medichannel.cache;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import lk.lankacare.medichannel.config.CacheControlFilter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

class CacheControlFilterTest {

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new HeaderController())
                .addFilters(new CacheControlFilter())
                .build();
    }

    @Test
    void publicCatalogueResponseCanBeCached() throws Exception {
        mockMvc.perform(get("/api/public/specialisations"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "public, max-age=60"))
                .andExpect(header().string("Vary", containsString("Accept-Encoding")));
    }

    @Test
    void personalApiResponseIsNotCached() throws Exception {
        mockMvc.perform(get("/api/patient/profile"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(header().string("Vary", containsString("Accept-Encoding")));
    }

    @RestController
    static class HeaderController {

        @GetMapping("/api/public/specialisations")
        String specialisations() {
            return "[]";
        }

        @GetMapping("/api/patient/profile")
        String profile() {
            return "{}";
        }
    }
}
