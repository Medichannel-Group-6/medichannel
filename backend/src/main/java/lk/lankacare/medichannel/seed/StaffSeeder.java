package lk.lankacare.medichannel.seed;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import lk.lankacare.medichannel.entity.enums.Role;

/**
 * Demo manager accounts (fictional people, .test addresses) when SEED_ENABLED=true.
 * Idempotent: accounts that already exist are left as they are.
 */
@Component
@Order(1)
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true")
public class StaffSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(StaffSeeder.class);

    private static final List<String[]> MANAGERS = List.of(
            new String[] {"manager1@lankacare.test", "Dilani Jayasekara"},
            new String[] {"manager2@lankacare.test", "Ruwan Wickramasinghe"});

    private final SeedSupport seedSupport;

    public StaffSeeder(SeedSupport seedSupport) {
        this.seedSupport = seedSupport;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!seedSupport.defaultPasswordUsable()) {
            log.warn("SEED_DEFAULT_PASSWORD is missing or does not meet the password rule; staff not seeded");
            return;
        }
        int created = 0;
        for (String[] manager : MANAGERS) {
            if (seedSupport.createUser(manager[0], Role.MANAGER, manager[1]).isPresent()) {
                created++;
            }
        }
        log.info("Staff seeder: {} manager accounts created, {} already present", created,
                MANAGERS.size() - created);
    }
}
