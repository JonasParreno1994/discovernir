import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

import 'catalog_api.dart';

void main() {
  const baseUrl = String.fromEnvironment(
    'DISCOVERNIR_API_URL',
    defaultValue: kDebugMode ? 'http://10.0.2.2:8001' : '',
  );
  runApp(DiscoverNirApp(baseUrl: Uri.tryParse(baseUrl)));
}

class DiscoverNirApp extends StatelessWidget {
  const DiscoverNirApp({super.key, required this.baseUrl});

  final Uri? baseUrl;

  @override
  Widget build(BuildContext context) {
    final url = baseUrl;
    final configured = url != null &&
        url.host.isNotEmpty &&
        (url.scheme == 'https' || (kDebugMode && url.scheme == 'http'));

    return MaterialApp(
      title: 'DiscoverNIR',
      theme: ThemeData(colorSchemeSeed: const Color(0xFF12655A)),
      home: configured
          ? ExploreScreen(baseUrl: url)
          : Scaffold(
              appBar: AppBar(title: const Text('DiscoverNIR')),
              body: const Center(
                child: Text('The DiscoverNIR API address is missing or invalid.'),
              ),
            ),
    );
  }
}

class ExploreScreen extends StatefulWidget {
  const ExploreScreen({super.key, required this.baseUrl});

  final Uri baseUrl;

  @override
  State<ExploreScreen> createState() => _ExploreScreenState();
}

class _ExploreScreenState extends State<ExploreScreen> {
  final _client = http.Client();
  late final _catalog = CatalogApi(widget.baseUrl, _client);
  List<Attraction>? _attractions;
  int? _nextPage;
  bool _loading = false;
  int? _failedPage;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _client.close();
    super.dispose();
  }

  Future<void> _load({int page = 1}) async {
    if (_loading) return;

    setState(() {
      _loading = true;
      _failedPage = null;
    });

    try {
      final result = await _catalog.attractions(page: page);
      if (!mounted) return;
      setState(() {
        _attractions = [
          if (page > 1) ...?_attractions,
          ...result.attractions,
        ];
        _nextPage = result.nextPage;
      });
    } on Exception {
      if (mounted) setState(() => _failedPage = page);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final attractions = _attractions;
    final nextPage = _nextPage;
    final failedPage = _failedPage;

    return Scaffold(
      appBar: AppBar(title: const Text('DiscoverNIR')),
      body: RefreshIndicator(
        onRefresh: _load,
        child: ListView.builder(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
          itemCount: (attractions?.length ?? 0) + 2,
          itemBuilder: (context, index) {
            if (index == 0) {
              return Padding(
                padding: const EdgeInsets.only(bottom: 16),
                child: Text(
                  'Explore attractions',
                  style: Theme.of(context).textTheme.headlineMedium,
                ),
              );
            }

            if (attractions != null && index <= attractions.length) {
              return AttractionCard(attraction: attractions[index - 1]);
            }

            if (_loading) {
              return const Center(child: CircularProgressIndicator());
            }

            if (failedPage != null) {
              return Column(
                children: [
                  const Text('Couldn’t load attractions.'),
                  TextButton(
                    onPressed: () => _load(page: failedPage),
                    child: const Text('Try again'),
                  ),
                ],
              );
            }

            if (nextPage != null) {
              return Center(
                child: OutlinedButton(
                  onPressed: () => _load(page: nextPage),
                  child: const Text('Load more'),
                ),
              );
            }

            if (attractions?.isEmpty ?? false) {
              return const Center(child: Text('No attractions to show yet.'));
            }

            return const SizedBox.shrink();
          },
        ),
      ),
    );
  }
}

class AttractionCard extends StatelessWidget {
  const AttractionCard({super.key, required this.attraction});

  final Attraction attraction;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final photo = attraction.photoUrl;
    final description = attraction.description;

    return Card(
      margin: const EdgeInsets.only(bottom: 16),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (photo != null)
            AspectRatio(
              aspectRatio: 16 / 9,
              child: Image.network(
                photo.toString(),
                fit: BoxFit.cover,
                semanticLabel: attraction.photoDescription,
                errorBuilder: (context, error, stackTrace) => ColoredBox(
                  color: theme.colorScheme.surfaceContainerHighest,
                  child: const Icon(Icons.image_not_supported_outlined),
                ),
              ),
            ),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(attraction.title, style: theme.textTheme.titleLarge),
                Text(attraction.municipality, style: theme.textTheme.labelLarge),
                if (description != null && description.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text(description),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
