<?php
/**
 * Flipbook Stüdyo: WordPress arayüzü olmadan, kendi tam ekran uygulaması (/flipbook-studyo/).
 * Giriş WordPress hesabıyla yapılır.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action( 'template_redirect', 'dfb_maybe_render_studio', 1 );

function dfb_maybe_render_studio() {
	if ( ! get_query_var( 'dfb_studio' ) ) {
		return;
	}
	if ( ! is_user_logged_in() ) {
		wp_safe_redirect( wp_login_url( dfb_studio_url() ) );
		exit;
	}
	if ( ! dfb_can_manage() ) {
		dfb_message_page( 403, 'Erişim yetkiniz yok', 'Flipbook Stüdyo\'yu kullanmak için dosya yükleme yetkisi olan bir hesapla giriş yapın.' );
	}
	nocache_headers();
	header( 'Content-Type: text/html; charset=utf-8' );
	header( 'X-Robots-Tag: noindex, nofollow' );
	header( 'X-Frame-Options: SAMEORIGIN' );

	$user = wp_get_current_user();
	$cfg  = array(
		'rest'       => esc_url_raw( rest_url( 'dfb/v1/' ) ),
		'nonce'      => wp_create_nonce( 'wp_rest' ),
		'worker'     => DFB_URL . 'assets/vendor/pdf.worker.min.js',
		'playerBase' => DFB_URL . 'player/',
		'publicBase' => home_url( '/' . DFB_PUBLIC_BASE . '/' ),
		'studioUrl'  => dfb_studio_url(),
		'adminUrl'   => admin_url(),
		'logoutUrl'  => wp_logout_url( dfb_studio_url() ),
		'maxUpload'  => (int) wp_max_upload_size(),
		'version'    => DFB_VERSION,
		'site'       => get_bloginfo( 'name' ),
		'user'       => array(
			'id'          => (int) $user->ID,
			'name'        => $user->display_name,
			'canEditAll'  => current_user_can( 'edit_others_posts' ),
		),
		'allowedExts' => dfb_allowed_file_exts(),
		'pdfLib'      => dfb_ensure_pdflib() ? dfb_pdflib_url() : '',
		'pdfLibCdn'   => dfb_pdflib_cdn(),
		'pdfLibSri'   => DFB_PDFLIB_SRI,
	);
	$v = DFB_VERSION;
	$u = DFB_URL;
	?>
<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Flipbook Stüdyo · <?php echo esc_html( get_bloginfo( 'name' ) ); ?></title>
<link rel="stylesheet" href="<?php echo esc_url( $u . 'player/player.css?v=' . $v ); ?>">
<link rel="stylesheet" href="<?php echo esc_url( $u . 'assets/app.css?v=' . $v ); ?>">
</head>
<body>
<div id="app"><div class="boot">Flipbook Stüdyo yükleniyor…</div></div>
<script>window.DFB = <?php echo wp_json_encode( $cfg, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE ); ?>;</script>
<script src="<?php echo esc_url( $u . 'assets/vendor/pdf.min.js?v=3.11.174' ); ?>"></script>
<script src="<?php echo esc_url( $u . 'assets/vendor/jszip.min.js?v=3.10.1' ); ?>"></script>
<script src="<?php echo esc_url( $u . 'player/page-flip.js?v=' . $v ); ?>"></script>
<script src="<?php echo esc_url( $u . 'player/player.js?v=' . $v ); ?>"></script>
<script src="<?php echo esc_url( $u . 'assets/app.js?v=' . $v ); ?>"></script>
</body>
</html>
	<?php
	exit;
}
