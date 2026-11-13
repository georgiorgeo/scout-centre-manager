package io.github.georgiorgeo.scoutcentre.centre;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface CentreMemberRepository extends JpaRepository<CentreMember, CentreMember.Key> {

	List<CentreMember> findByIdUserId(UUID userId);

	List<CentreMember> findByIdCentreId(UUID centreId);

}
