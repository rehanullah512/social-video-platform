import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';

import 'auth_service.dart';

class FeedScreen extends StatefulWidget {
  const FeedScreen({super.key, required this.auth});
  final AuthService auth;

  @override
  State<FeedScreen> createState() => _FeedScreenState();
}

class _FeedScreenState extends State<FeedScreen> {
  final List<Map<String, dynamic>> _posts = [];
  String? _nextCursor;
  String? _error;
  bool _loading = true;
  bool _loadingMore = false;

  @override
  void initState() {
    super.initState();
    _loadFirstPage();
  }

  Future<void> _loadFirstPage() async {
    setState(() { _loading = true; _error = null; });
    try {
      final result = await widget.auth.getFeed();
      if (!mounted) return;
      setState(() {
        _posts
          ..clear()
          ..addAll((result['posts'] as List).map((item) => Map<String, dynamic>.from(item as Map)));
        _nextCursor = result['nextCursor'] as String?;
      });
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _loadMore() async {
    final cursor = _nextCursor;
    if (cursor == null || _loadingMore) return;
    setState(() { _loadingMore = true; _error = null; });
    try {
      final result = await widget.auth.getFeed(cursor: cursor);
      if (!mounted) return;
      setState(() {
        _posts.addAll((result['posts'] as List).map((item) => Map<String, dynamic>.from(item as Map)));
        _nextCursor = result['nextCursor'] as String?;
      });
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _loadingMore = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Creator feed'),
        actions: [
          IconButton(
            tooltip: 'Refresh feed',
            onPressed: _loading ? null : _loadFirstPage,
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null && _posts.isEmpty
              ? Center(child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    Text(_error!, textAlign: TextAlign.center),
                    const SizedBox(height: 12),
                    FilledButton(onPressed: _loadFirstPage, child: const Text('Try again')),
                  ]),
                ))
              : RefreshIndicator(
                  onRefresh: _loadFirstPage,
                  child: ListView.builder(
                    padding: const EdgeInsets.all(12),
                    itemCount: _posts.length + 1,
                    itemBuilder: (context, index) {
                      if (index == _posts.length) {
                        if (_nextCursor == null) {
                          return Padding(
                            padding: const EdgeInsets.all(20),
                            child: Center(child: Text(_posts.isEmpty ? 'No videos yet. Follow creators to build your feed.' : 'You are all caught up.')),
                          );
                        }
                        return Padding(
                          padding: const EdgeInsets.all(16),
                          child: Center(
                            child: _loadingMore
                                ? const CircularProgressIndicator()
                                : OutlinedButton(onPressed: _loadMore, child: const Text('Load more')),
                          ),
                        );
                      }
                      return FeedPostCard(auth: widget.auth, post: _posts[index]);
                    },
                  ),
                ),
    );
  }
}

class FeedPostCard extends StatefulWidget {
  const FeedPostCard({super.key, required this.auth, required this.post});
  final AuthService auth;
  final Map<String, dynamic> post;

  @override
  State<FeedPostCard> createState() => _FeedPostCardState();
}

class _FeedPostCardState extends State<FeedPostCard> {
  VideoPlayerController? _controller;
  bool _videoLoading = true;
  String? _videoError;
  bool _liked = false;
  bool _likeBusy = false;
  int _likeCount = 0;

  @override
  void initState() {
    super.initState();
    _liked = widget.post['liked_by_viewer'] == true;
    _likeCount = (widget.post['like_count'] as num?)?.toInt() ?? 0;
    _loadVideo();
  }

  Future<void> _loadVideo() async {
    try {
      final url = await widget.auth.getPlaybackUrl(widget.post['media_asset_id'] as String);
      final controller = VideoPlayerController.networkUrl(Uri.parse(url));
      await controller.initialize();
      await controller.setLooping(true);
      if (!mounted) {
        await controller.dispose();
        return;
      }
      setState(() {
        _controller = controller;
        _videoLoading = false;
      });
    } catch (error) {
      if (mounted) setState(() {
        _videoError = error.toString();
        _videoLoading = false;
      });
    }
  }

  Future<void> _reportPost() async {
    final detailsController = TextEditingController();
    var category = 'spam';
    final report = await showDialog<Map<String, String>>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: const Text('Report video'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                value: category,
                decoration: const InputDecoration(labelText: 'Reason'),
                items: const [
                  DropdownMenuItem(value: 'harassment', child: Text('Harassment')),
                  DropdownMenuItem(value: 'spam', child: Text('Spam')),
                  DropdownMenuItem(value: 'impersonation', child: Text('Impersonation')),
                  DropdownMenuItem(value: 'sexual_content', child: Text('Sexual content')),
                  DropdownMenuItem(value: 'violence', child: Text('Violence')),
                  DropdownMenuItem(value: 'child_safety', child: Text('Child safety')),
                  DropdownMenuItem(value: 'other', child: Text('Other')),
                ],
                onChanged: (value) {
                  if (value != null) setDialogState(() => category = value);
                },
              ),
              const SizedBox(height: 12),
              TextField(
                controller: detailsController,
                maxLength: 2000,
                maxLines: 3,
                decoration: const InputDecoration(
                  labelText: 'Additional details (optional)',
                  border: OutlineInputBorder(),
                ),
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(dialogContext), child: const Text('Cancel')),
            FilledButton(
              onPressed: () => Navigator.pop(dialogContext, {
                'category': category,
                'details': detailsController.text.trim(),
              }),
              child: const Text('Submit report'),
            ),
          ],
        ),
      ),
    );
    detailsController.dispose();
    if (report == null || !mounted) return;
    try {
      await widget.auth.reportPost(
        postId: widget.post['id'] as String,
        category: report['category']!,
        details: report['details']!,
      );
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Report submitted for review.')),
      );
    } catch (error) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(error.toString())),
      );
    }
  }

  Future<void> _toggleLike() async {
    if (_likeBusy) return;
    final next = !_liked;
    setState(() => _likeBusy = true);
    try {
      await widget.auth.setPostLiked(postId: widget.post['id'] as String, liked: next);
      if (mounted) setState(() {
        _liked = next;
        _likeCount += next ? 1 : -1;
      });
    } catch (error) {
      if (mounted) setState(() => _videoError = error.toString());
    } finally {
      if (mounted) setState(() => _likeBusy = false);
    }
  }

  @override
  void dispose() {
    _controller?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final name = (widget.post['display_name'] as String?)?.trim();
    final username = widget.post['username'] as String? ?? 'creator';
    final caption = widget.post['caption'] as String? ?? '';
    return Card(
      clipBehavior: Clip.antiAlias,
      margin: const EdgeInsets.only(bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ListTile(
            leading: const CircleAvatar(child: Icon(Icons.person_outline)),
            title: Text(name?.isNotEmpty == true ? name! : '@$username'),
            subtitle: Text('@$username'),
            trailing: PopupMenuButton<String>(
              tooltip: 'Post options',
              onSelected: (value) {
                if (value == 'report') _reportPost();
              },
              itemBuilder: (_) => const [
                PopupMenuItem(value: 'report', child: Text('Report video')),
              ],
            ),
          ),
          AspectRatio(
            aspectRatio: _controller?.value.aspectRatio ?? 16 / 9,
            child: ColoredBox(
              color: Colors.black,
              child: _controller != null && _controller!.value.isInitialized
                  ? Stack(
                      alignment: Alignment.center,
                      children: [
                        VideoPlayer(_controller!),
                        IconButton.filledTonal(
                          tooltip: _controller!.value.isPlaying ? 'Pause video' : 'Play video',
                          onPressed: () => setState(() {
                            _controller!.value.isPlaying ? _controller!.pause() : _controller!.play();
                          }),
                          icon: Icon(_controller!.value.isPlaying ? Icons.pause : Icons.play_arrow),
                        ),
                      ],
                    )
                  : Center(
                      child: _videoLoading
                          ? const CircularProgressIndicator(color: Colors.white)
                          : Padding(
                              padding: const EdgeInsets.all(16),
                              child: Text(
                                _videoError ?? 'Video is not available.',
                                textAlign: TextAlign.center,
                                style: const TextStyle(color: Colors.white),
                              ),
                            ),
                    ),
            ),
          ),
          if (caption.isNotEmpty)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 4),
              child: Text(caption),
            ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8),
            child: Row(
              children: [
                IconButton(
                  tooltip: _liked ? 'Unlike' : 'Like',
                  onPressed: _likeBusy ? null : _toggleLike,
                  icon: Icon(_liked ? Icons.favorite : Icons.favorite_border,
                      color: _liked ? Theme.of(context).colorScheme.error : null),
                ),
                Text('$_likeCount'),
                const Spacer(),
                Text(
                  DateTime.tryParse(widget.post['created_at'].toString())?.toLocal().toString().split('.').first ?? '',
                  style: Theme.of(context).textTheme.bodySmall,
                ),
                const SizedBox(width: 12),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
