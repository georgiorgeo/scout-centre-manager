package io.github.georgiorgeo.scoutcentre.centre;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface CentreRepository extends JpaRepository<Centre, UUID> {

	Optional<Centre> findByName(String name);

}
