package io.github.georgiorgeo.scoutcentre.common;

import java.io.IOException;
import java.time.Duration;
import java.util.List;

import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

/**
 * Serves the browser app (web/dist, copied to static/ by the build). Its own routes, such as
 * /bookings/42, get index.html so a reload or a shared link opens the right screen.
 * Spring Boot's default static mapping is switched off in application.properties so this one is the only one.
 */
@Configuration
class WebAppConfig implements WebMvcConfigurer {

	private static final String LOCATION = "classpath:/static/";

	/** Paths that belong to the server: a miss there is a real 404, never the app. */
	private static final List<String> SERVER_PATHS = List.of("api/", "v3/", "login", "logout", "oauth2/", "error");

	@Override
	public void addResourceHandlers(ResourceHandlerRegistry registry) {
		// Build output with the content hash in the name never changes, so it can be kept for a year.
		registry.addResourceHandler("/assets/**")
			.addResourceLocations(LOCATION + "assets/")
			.setCacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable());

		// index.html, sw.js and the manifest must be checked every time, or updates never arrive.
		registry.addResourceHandler("/**")
			.addResourceLocations(LOCATION)
			.setCacheControl(CacheControl.noCache())
			.resourceChain(false)
			.addResolver(new AppRoutes());
	}

	private static final class AppRoutes extends PathResourceResolver {

		@Override
		protected Resource getResource(String path, Resource location) throws IOException {
			Resource found = super.getResource(path, location);
			if (found != null) {
				return found;
			}
			boolean server = SERVER_PATHS.stream().anyMatch(path::startsWith);
			boolean file = path.substring(path.lastIndexOf('/') + 1).contains(".");
			return server || file ? null : super.getResource("index.html", location);
		}

	}

}
