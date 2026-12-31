import 'package:flutter/material.dart';

import 'auth_service.dart';

class PrivacySettingsScreen extends StatefulWidget {
  const PrivacySettingsScreen({super.key, required this.auth});
  final AuthService auth;

  @override
  State<PrivacySettingsScreen> createState() => _PrivacySettingsScreenState();
}

class _PrivacySettingsScreenState extends State<PrivacySettingsScreen> {
  final _username = TextEditingController();
  String _visibility = 'public';
  bool _loading = true;
  bool _busy = false;
  String? _message;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _username.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final visibility = await widget.auth.getProfileVisibility();
      if (mounted) setState(() => _visibility = visibility);
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _saveVisibility(String value) async {
    setState(() { _busy = true; _error = null; _message = null; });
    try {
      final saved = await widget.auth.setProfileVisibility(value);
      if (mounted) setState(() {
        _visibility = saved;
        _message = 'Profile visibility updated.';
      });
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _relationship(String kind, bool enabled) async {
    final username = _username.text.trim();
    if (!RegExp(r'^[a-zA-Z0-9_.]{3,30}$').hasMatch(username)) {
      setState(() => _error = 'Enter a valid username (3–30 letters, numbers, dots or underscores).');
      return;
    }
    setState(() { _busy = true; _error = null; _message = null; });
    try {
      await widget.auth.setRelationship(username: username, kind: kind, enabled: enabled);
      if (mounted) setState(() {
        _message = '${kind == 'blocks' ? 'Block' : 'Mute'} ${enabled ? 'added' : 'removed'} for @$username.';
      });
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Privacy and safety')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(20),
              children: [
                Text('Profile visibility', style: Theme.of(context).textTheme.titleLarge),
                const SizedBox(height: 8),
                SegmentedButton<String>(
                  segments: const [
                    ButtonSegment(value: 'public', label: Text('Public'), icon: Icon(Icons.public)),
                    ButtonSegment(value: 'private', label: Text('Private'), icon: Icon(Icons.lock_outline)),
                  ],
                  selected: {_visibility},
                  onSelectionChanged: _busy ? null : (values) => _saveVisibility(values.first),
                ),
                const SizedBox(height: 8),
                Text(_visibility == 'private'
                    ? 'Only you and approved followers can view your creator profile.'
                    : 'Anyone can view your creator profile.'),
                const Divider(height: 32),
                Text('Manage accounts', style: Theme.of(context).textTheme.titleLarge),
                const SizedBox(height: 8),
                TextField(
                  controller: _username,
                  decoration: const InputDecoration(
                    labelText: 'Username',
                    hintText: 'creator_name',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    OutlinedButton.icon(
                      onPressed: _busy ? null : () => _relationship('blocks', true),
                      icon: const Icon(Icons.block),
                      label: const Text('Block'),
                    ),
                    OutlinedButton(
                      onPressed: _busy ? null : () => _relationship('blocks', false),
                      child: const Text('Unblock'),
                    ),
                    OutlinedButton.icon(
                      onPressed: _busy ? null : () => _relationship('mutes', true),
                      icon: const Icon(Icons.volume_off_outlined),
                      label: const Text('Mute'),
                    ),
                    OutlinedButton(
                      onPressed: _busy ? null : () => _relationship('mutes', false),
                      child: const Text('Unmute'),
                    ),
                  ],
                ),
                if (_busy) ...[
                  const SizedBox(height: 16),
                  const LinearProgressIndicator(),
                ],
                if (_message != null) ...[
                  const SizedBox(height: 16),
                  Text(_message!, style: TextStyle(color: Theme.of(context).colorScheme.primary)),
                ],
                if (_error != null) ...[
                  const SizedBox(height: 16),
                  Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error)),
                ],
              ],
            ),
    );
  }
}
