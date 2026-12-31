import 'package:flutter/material.dart';

import 'auth_service.dart';

class CreatorDiscoveryScreen extends StatefulWidget {
  const CreatorDiscoveryScreen({super.key, required this.auth});
  final AuthService auth;

  @override
  State<CreatorDiscoveryScreen> createState() => _CreatorDiscoveryScreenState();
}

class _CreatorDiscoveryScreenState extends State<CreatorDiscoveryScreen> {
  final _username = TextEditingController();
  Map<String, dynamic>? _creator;
  bool _loading = false;
  bool _followingBusy = false;
  bool _following = false;
  String? _error;

  @override
  void dispose() { _username.dispose(); super.dispose(); }

  Future<void> _search() async {
    final username = _username.text.trim();
    if (!RegExp(r'^[a-zA-Z0-9_.]{3,30}$').hasMatch(username)) {
      setState(() => _error = 'Enter a valid username (3–30 letters, numbers, dots or underscores).');
      return;
    }
    setState(() { _loading = true; _error = null; _creator = null; _following = false; });
    try {
      final creator = await widget.auth.getCreatorProfile(username);
      final following = await widget.auth.getFollowStatus(username);
      if (mounted) setState(() {
        _creator = creator;
        _following = following;
      });
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _toggleFollow() async {
    final username = _creator?['username'] as String?;
    if (username == null) return;
    setState(() { _followingBusy = true; _error = null; });
    try {
      final result = await widget.auth.setFollowing(username: username, follow: !_following);
      if (mounted) setState(() {
        _following = result['following'] == true;
        _creator = {...?_creator, 'follower_count': result['followerCount']};
      });
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _followingBusy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final creator = _creator;
    return Scaffold(
      appBar: AppBar(title: const Text('Discover creators')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          const Text('Find a creator by username.'),
          const SizedBox(height: 12),
          TextField(
            controller: _username,
            textInputAction: TextInputAction.search,
            onSubmitted: (_) => _search(),
            decoration: InputDecoration(
              labelText: 'Creator username',
              hintText: 'e.g. creator_name',
              border: const OutlineInputBorder(),
              suffixIcon: IconButton(
                tooltip: 'Search creators',
                onPressed: _loading ? null : _search,
                icon: const Icon(Icons.search),
              ),
            ),
          ),
          const SizedBox(height: 12),
          FilledButton(onPressed: _loading ? null : _search, child: _loading ? const SizedBox(height: 18, width: 18, child: CircularProgressIndicator(strokeWidth: 2)) : const Text('Search')) ,
          if (_error != null) ...[
            const SizedBox(height: 12),
            Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error)),
          ],
          if (creator != null) ...[
            const SizedBox(height: 24),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const CircleAvatar(radius: 28, child: Icon(Icons.person, size: 30)),
                    const SizedBox(height: 12),
                    Text((creator['display_name'] as String?)?.isNotEmpty == true ? creator['display_name'] as String : creator['username'] as String, style: Theme.of(context).textTheme.titleLarge),
                    Text('@${creator['username']}'),
                    const SizedBox(height: 16),
                    Row(
                      children: [
                        Expanded(child: _Count(label: 'Followers', count: creator['follower_count'])),
                        Expanded(child: _Count(label: 'Following', count: creator['following_count'])),
                      ],
                    ),
                    const SizedBox(height: 18),
                    SizedBox(width: double.infinity, child: FilledButton.icon(
                      onPressed: _followingBusy ? null : _toggleFollow,
                      icon: Icon(_following ? Icons.person_remove_outlined : Icons.person_add_alt_1),
                      label: Text(_following ? 'Unfollow' : 'Follow'),
                    )),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _Count extends StatelessWidget {
  const _Count({required this.label, required this.count});
  final String label;
  final dynamic count;
  @override
  Widget build(BuildContext context) => Column(children: [
    Text('${count ?? 0}', style: Theme.of(context).textTheme.titleMedium),
    Text(label),
  ]);
}
