package lk.lankacare.medichannel.crypto;

import java.time.LocalDate;

import org.springframework.stereotype.Component;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

/** Stores a LocalDate as an encrypted ISO string (yyyy-MM-dd), e.g. patients.date_of_birth_enc. */
@Converter(autoApply = false)
@Component
public class EncryptedLocalDateConverter implements AttributeConverter<LocalDate, String> {

    private final AesGcmEncryptor encryptor;

    public EncryptedLocalDateConverter(AesGcmEncryptor encryptor) {
        this.encryptor = encryptor;
    }

    @Override
    public String convertToDatabaseColumn(LocalDate attribute) {
        return attribute == null ? null : encryptor.encrypt(attribute.toString());
    }

    @Override
    public LocalDate convertToEntityAttribute(String dbData) {
        return dbData == null ? null : LocalDate.parse(encryptor.decrypt(dbData));
    }
}
