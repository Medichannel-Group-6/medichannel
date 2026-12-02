package lk.lankacare.medichannel.config;

import java.time.Clock;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import lk.lankacare.medichannel.common.util.TimeUtil;

/** Inject this Clock instead of calling now() directly, so time rules stay testable. */
@Configuration
public class ClockConfig {

    @Bean
    public Clock clock() {
        return Clock.system(TimeUtil.COLOMBO);
    }
}
