import 'dart:convert';

import 'package:http/http.dart' as http;

class CatalogApi {
  CatalogApi(this.baseUrl, this.client);

  final Uri baseUrl;
  final http.Client client;

  Future<AttractionPage> attractions({int page = 1}) async {
    final uri = baseUrl
        .resolve('/api/public/attractions')
        .replace(queryParameters: {'page': '$page'});
    final response = await client
        .get(uri, headers: {'Accept': 'application/json'})
        .timeout(const Duration(seconds: 15));

    if (response.statusCode != 200) {
      throw CatalogException(response.statusCode);
    }

    final payload = jsonDecode(utf8.decode(response.bodyBytes))
        as Map<String, dynamic>;
    final meta = payload['meta'] as Map<String, dynamic>;
    final currentPage = meta['current_page'] as int;
    final lastPage = meta['last_page'] as int;
    final listings = payload['data'] as List<dynamic>;

    return AttractionPage(
      attractions: [
        for (final listing in listings)
          Attraction.fromJson(listing as Map<String, dynamic>, uri),
      ],
      nextPage: currentPage < lastPage ? currentPage + 1 : null,
    );
  }
}

class CatalogException implements Exception {
  const CatalogException(this.statusCode);

  final int statusCode;
}

class AttractionPage {
  const AttractionPage({required this.attractions, required this.nextPage});

  final List<Attraction> attractions;
  final int? nextPage;
}

class Attraction {
  const Attraction({
    required this.title,
    required this.municipality,
    required this.description,
    required this.photoUrl,
    required this.photoDescription,
  });

  factory Attraction.fromJson(Map<String, dynamic> json, Uri requestUri) {
    final lgu = json['lgu'] as Map<String, dynamic>;
    final photos = json['photos'] as List<dynamic>;
    final photo = photos.isEmpty ? null : photos.first as Map<String, dynamic>;

    return Attraction(
      title: json['title'] as String,
      municipality: lgu['name'] as String,
      description: json['description'] as String?,
      photoUrl: photo == null ? null : requestUri.resolve(photo['url'] as String),
      photoDescription: photo?['alt_text'] as String?,
    );
  }

  final String title;
  final String municipality;
  final String? description;
  final Uri? photoUrl;
  final String? photoDescription;
}
