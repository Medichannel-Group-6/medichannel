package lk.lankacare.medichannel.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;

import com.github.benmanes.caffeine.cache.Cache;
import lk.lankacare.medichannel.dto.catalogue.PublicDoctorSearch;
import lk.lankacare.medichannel.service.DoctorService;
import lk.lankacare.medichannel.service.PublicDoctorService;
import lk.lankacare.medichannel.service.SpecialisationService;
import org.junit.jupiter.api.Test;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.caffeine.CaffeineCache;
import org.springframework.cache.caffeine.CaffeineCacheManager;
import org.springframework.core.env.PropertySource;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class CachePolicyTest {

    @Test
    void cacheManagerDefinesOnlyPublicCatalogueCachesAndRecordsStats() {
        CaffeineCacheManager manager = (CaffeineCacheManager) new CacheConfig().cacheManager();

        assertThat(manager.getCacheNames())
                .containsExactlyInAnyOrder("specialisations", "publicDoctors", "publicDoctor");

        Cache<Object, Object> nativeCache =
                ((CaffeineCache) manager.getCache("publicDoctor")).getNativeCache();
        assertThat(nativeCache.policy().expireAfterWrite()).isPresent();
        assertThat(nativeCache.policy().expireAfterWrite().orElseThrow().getExpiresAfter())
                .isEqualTo(Duration.ofMinutes(10));
        assertThat(nativeCache.policy().eviction().orElseThrow().getMaximum()).isEqualTo(500L);
        nativeCache.put(42L, "profile");
        nativeCache.getIfPresent(42L);
        assertThat(nativeCache.stats().hitCount()).isEqualTo(1);
    }

    @Test
    void serviceCacheAnnotationsUsePublicKeysAndEvictChangedCatalogueData() throws Exception {
        Cacheable specialisations = SpecialisationService.class
                .getMethod("publicList")
                .getAnnotation(Cacheable.class);
        assertThat(specialisations.cacheNames()).containsExactly("specialisations");

        Cacheable search = PublicDoctorService.class
                .getMethod("search", PublicDoctorSearch.class)
                .getAnnotation(Cacheable.class);
        assertThat(search.cacheNames()).containsExactly("publicDoctors");
        assertThat(search.key()).isEqualTo("#p0");

        Cacheable profile = PublicDoctorService.class
                .getMethod("get", Long.class)
                .getAnnotation(Cacheable.class);
        assertThat(profile.cacheNames()).containsExactly("publicDoctor");
        assertThat(profile.key()).isEqualTo("#p0");

        for (String method : new String[] {"create", "update", "setActive"}) {
            CacheEvict specialisationEviction = findEviction(
                    SpecialisationService.class, method);
            assertThat(specialisationEviction.allEntries()).isTrue();
            assertThat(specialisationEviction.cacheNames())
                    .contains("specialisations", "publicDoctors", "publicDoctor");

            CacheEvict doctorEviction = findEviction(DoctorService.class, method);
            assertThat(doctorEviction.allEntries()).isTrue();
            assertThat(doctorEviction.cacheNames()).contains("publicDoctors", "publicDoctor");
        }
    }

    @Test
    void filterSetsPublicAndPrivateApiHeadersAndVary() throws Exception {
        assertHeaders("/api/public/specialisations", "public, max-age=60");
        assertHeaders("/api/public/doctors", "public, max-age=60");
        assertHeaders("/api/public/doctors/42", "public, max-age=60");
        assertHeaders("/api/patient/profile", "no-store");
        assertHeaders("/api/public/notices", "no-store");
    }

    @Test
    void filterLeavesNonApiResponseCachePolicyUnchanged() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/actuator/health");
        MockHttpServletResponse response = new MockHttpServletResponse();
        new CacheControlFilter().doFilter(request, response, new MockFilterChain());

        assertThat(response.getHeader("Cache-Control")).isNull();
        assertThat(response.getHeader("Vary")).isNull();
    }

    @Test
    void applicationYamlEnablesJsonAndTextCompressionAtOneKilobyte() throws Exception {
        PropertySource<?> application = new YamlPropertySourceLoader()
                .load("application", new ClassPathResource("application.yml"))
                .get(0);

        assertThat(application.getProperty("server.compression.enabled")).isEqualTo(true);
        assertThat(application.getProperty("server.compression.mime-types"))
                .isEqualTo("application/json,text/html,text/plain");
        assertThat(application.getProperty("server.compression.min-response-size")).isEqualTo(1024);
    }

    private static CacheEvict findEviction(Class<?> service, String method) {
        return java.util.Arrays.stream(service.getMethods())
                .filter(candidate -> candidate.getName().equals(method))
                .map(candidate -> candidate.getAnnotation(CacheEvict.class))
                .filter(annotation -> annotation != null)
                .findFirst()
                .orElseThrow();
    }

    private static void assertHeaders(String path, String cacheControl) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", path);
        MockHttpServletResponse response = new MockHttpServletResponse();
        new CacheControlFilter().doFilter(request, response, new MockFilterChain());

        assertThat(response.getHeader("Cache-Control")).isEqualTo(cacheControl);
        assertThat(response.getHeaders("Vary")).contains("Accept-Encoding");
    }
}
