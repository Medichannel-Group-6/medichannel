package lk.lankacare.medichannel.cache;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import lk.lankacare.medichannel.dto.catalogue.SpecialisationDto;
import lk.lankacare.medichannel.dto.catalogue.SpecialisationRequest;
import lk.lankacare.medichannel.entity.Specialisation;
import lk.lankacare.medichannel.repository.SpecialisationRepository;
import lk.lankacare.medichannel.service.SpecialisationService;
import lk.lankacare.medichannel.support.IntegrationTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.interceptor.SimpleKey;
import org.springframework.transaction.annotation.Transactional;

@Transactional
class CacheEvictionIT extends IntegrationTestBase {

    @Autowired
    private SpecialisationService specialisationService;

    @Autowired
    private SpecialisationRepository specialisationRepository;

    @Autowired
    private CacheManager cacheManager;

    @Test
    void publicListUsesCacheAndUpdateEvictsIt() {
        Cache cache = cacheManager.getCache("specialisations");
        assertThat(cache).isNotNull();
        cache.clear();

        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        Specialisation specialisation = specialisationRepository.saveAndFlush(
                new Specialisation("Cache test " + suffix, "Before update"));

        var firstCall = specialisationService.publicList();
        assertThat(cache.get(SimpleKey.EMPTY)).isNotNull();

        var secondCall = specialisationService.publicList();
        assertThat(secondCall).isSameAs(firstCall);

        SpecialisationDto updated = specialisationService.update(
                specialisation.getId(),
                new SpecialisationRequest("Cache test " + suffix, "After update"));

        assertThat(updated.description()).isEqualTo("After update");
        assertThat(cache.get(SimpleKey.EMPTY)).isNull();
        assertThat(specialisationService.publicList())
                .anySatisfy(item -> {
                    assertThat(item.id()).isEqualTo(specialisation.getId());
                    assertThat(item.description()).isEqualTo("After update");
                });
    }
}
