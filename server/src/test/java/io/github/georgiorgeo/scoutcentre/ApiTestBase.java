package io.github.georgiorgeo.scoutcentre;

import java.util.UUID;

import io.github.georgiorgeo.scoutcentre.centre.AppUser;
import io.github.georgiorgeo.scoutcentre.centre.AppUserRepository;
import io.github.georgiorgeo.scoutcentre.centre.Centre;
import io.github.georgiorgeo.scoutcentre.centre.CentreMember;
import io.github.georgiorgeo.scoutcentre.centre.CentreMemberRepository;
import io.github.georgiorgeo.scoutcentre.centre.CentreRepository;
import io.github.georgiorgeo.scoutcentre.centre.CentreRole;
import org.junit.jupiter.api.BeforeEach;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Each test gets its own fake centre with a leader and a co-manager, plus an outsider
 * who leads a different centre.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
public abstract class ApiTestBase {

	@Autowired
	protected MockMvc mvc;

	@Autowired
	CentreRepository centres;

	@Autowired
	AppUserRepository users;

	@Autowired
	CentreMemberRepository members;

	protected UUID centreId;

	protected String leader;

	protected String coManager;

	protected String outsider;

	@BeforeEach
	void createCentre() {
		String tag = UUID.randomUUID().toString().substring(0, 8);
		centreId = newCentre("Test centre " + tag);
		leader = newUser("leader-" + tag, centreId, CentreRole.LEADER);
		coManager = newUser("co-" + tag, centreId, CentreRole.CO_MANAGER);
		outsider = newUser("outsider-" + tag, newCentre("Other centre " + tag), CentreRole.LEADER);
	}

	private UUID newCentre(String name) {
		return centres.save(new Centre(UUID.randomUUID(), name, "A")).getId();
	}

	private String newUser(String name, UUID centre, CentreRole role) {
		AppUser u = users.save(new AppUser(UUID.randomUUID(), name + "@example.test", name));
		members.save(new CentreMember(centre, u.getId(), role));
		return u.getEmail();
	}

	protected String base() {
		return "/api/centres/" + centreId;
	}

	protected ResultActions getAs(String email, String path) throws Exception {
		return mvc.perform(get(path).with(user(email)));
	}

	protected ResultActions putAs(String email, String path, String json) throws Exception {
		return send(put(path), email, json);
	}

	protected ResultActions postAs(String email, String path, String json) throws Exception {
		return send(post(path), email, json);
	}

	private ResultActions send(MockHttpServletRequestBuilder request, String email, String json) throws Exception {
		return mvc.perform(request.with(user(email)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(json));
	}

}
