<?php
/**
 * Herkese açık flipbook sayfası (/flipbook/<slug>/) ve [flipbook] kısa kodu.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action( 'template_redirect', 'dfb_maybe_render_public', 1 );

function dfb_message_page( $status, $title, $text ) {
	status_header( $status );
	nocache_headers();
	header( 'Content-Type: text/html; charset=utf-8' );
	header( 'X-Robots-Tag: noindex, nofollow' );
	echo '<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>' . esc_html( $title ) . '</title><style>body{font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#f4f5f7;color:#374151;padding:24px;box-sizing:border-box;text-align:center}b{display:block;font-size:18px;color:#111827;margin-bottom:4px}</style></head><body><p><b>' . esc_html( $title ) . '</b>' . esc_html( $text ) . '</p></body></html>';
	exit;
}

function dfb_maybe_render_public() {
	$slug = get_query_var( 'dfb_book' );
	if ( ! $slug ) {
		return;
	}
	$post = dfb_get_book_by_slug( $slug );
	if ( ! $post ) {
		dfb_message_page( 404, 'Flipbook bulunamadı', 'Bu flipbook bulunamadı ya da kaldırıldı.' );
	}
	if ( ! dfb_is_active( $post->ID ) ) {
		dfb_message_page( 404, 'Bu flipbook şu an yayında değil', 'Daha sonra tekrar deneyin ya da linki paylaşan kişiyle iletişime geçin.' );
	}
	$info  = dfb_book_info( $post );
	$base  = $info['files_url'];
	$dir   = dfb_book_dir( $info['slug'] );
	$ver   = file_exists( $dir . '/data.js' ) ? filemtime( $dir . '/data.js' ) : DFB_VERSION;
	$title = $info['title'];
	$noidx = ! empty( $info['settings']['noindex'] );
	$embed = isset( $_GET['embed'] ); // phpcs:ignore
	$start = isset( $_GET['sayfa'] ) ? max( 1, (int) $_GET['sayfa'] ) : 0; // phpcs:ignore
	$nofs  = isset( $_GET['tamekran'] ) && '0' === $_GET['tamekran']; // phpcs:ignore

	if ( ! is_user_logged_in() || ! current_user_can( 'edit_post', $post->ID ) ) {
		dfb_count_view( $post->ID );
	}

	status_header( 200 );
	header( 'Content-Type: text/html; charset=utf-8' );
	if ( $noidx ) {
		header( 'X-Robots-Tag: noindex, nofollow' );
	}
	$og_img = file_exists( $dir . '/cover.jpg' ) ? $base . 'cover.jpg' : $base . $info['prefix'] . 'thumbs/001.jpg';
	$opts   = array(
		'hash'          => ! $embed,
		'start'         => $start,
		'hideFullscreen' => $nofs,
	);
	?>
<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<?php if ( $noidx ) : ?>
<meta name="robots" content="noindex, nofollow">
<?php endif; ?>
<title><?php echo esc_html( $title ); ?></title>
<base href="<?php echo esc_url( $base ); ?>">
<meta property="og:type" content="website">
<meta property="og:title" content="<?php echo esc_attr( $title ); ?>">
<meta property="og:image" content="<?php echo esc_url( $og_img ); ?>">
<meta property="og:url" content="<?php echo esc_url( $info['url'] ); ?>">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="<?php echo esc_url( DFB_URL . 'player/player.css?v=' . DFB_VERSION ); ?>">
<style>html,body{margin:0;height:100%;background:#111}#flipbook{height:100%}</style>
</head>
<body>
<div id="flipbook"></div>
<script src="<?php echo esc_url( DFB_URL . 'player/page-flip.js?v=' . DFB_VERSION ); ?>"></script>
<script src="<?php echo esc_url( DFB_URL . 'player/player.js?v=' . DFB_VERSION ); ?>"></script>
<script src="data.js?v=<?php echo esc_attr( $ver ); ?>"></script>
<script>FlipbookPlayer.mount(document.getElementById('flipbook'), window.FLIPBOOK_DATA, <?php echo wp_json_encode( $opts ); ?>);</script>
</body>
</html>
	<?php
	exit;
}

/**
 * [flipbook slug="ornek" height="640" sayfa="1"] — flipbook'u bir sayfa/yazı içine gömer.
 */
function dfb_shortcode( $atts ) {
	$a    = shortcode_atts(
		array(
			'slug'   => '',
			'height' => '640',
			'sayfa'  => '',
		),
		$atts,
		'flipbook'
	);
	$post = dfb_get_book_by_slug( $a['slug'] );
	if ( ! $post ) {
		return current_user_can( 'upload_files' ) ? '<p><em>Flipbook bulunamadı: ' . esc_html( $a['slug'] ) . '</em></p>' : '';
	}
	$h    = preg_match( '/^\d+(px|vh|%)?$/', $a['height'] ) ? $a['height'] : '640';
	$h    = ctype_digit( $h ) ? $h . 'px' : $h;
	$args = array( 'embed' => '1' );
	if ( (int) $a['sayfa'] > 1 ) {
		$args['sayfa'] = (int) $a['sayfa'];
	}
	$url = add_query_arg( $args, dfb_public_url( $a['slug'] ) );
	return '<div class="dfb-embed" style="position:relative;width:100%;height:' . esc_attr( $h ) . '"><iframe src="' . esc_url( $url ) . '" title="' . esc_attr( $post->post_title ) . '" style="position:absolute;inset:0;width:100%;height:100%;border:0" allow="fullscreen; autoplay" allowfullscreen loading="lazy"></iframe></div>';
}
add_shortcode( 'flipbook', 'dfb_shortcode' );
