<?php
/**
 * Plugin Name:       Digitallica Flipbook
 * Description:       PDF'lerden sayfa çevirme efektli flipbook üretir. Kendi tam ekran stüdyosunda (/flipbook-studyo/) link, video, ses ve görsel eklenir; herkese açık link, embed kodu, HTML5 ve SCORM (1.2 / 2004) çıktısı verir.
 * Version:           1.2.3
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Author:            Digitallica
 * Text Domain:       digitallica-flipbook
 * License:           GPL-2.0-or-later
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'DFB_VERSION', '1.2.3' );
define( 'DFB_FILE', __FILE__ );
define( 'DFB_DIR', plugin_dir_path( __FILE__ ) );
define( 'DFB_URL', plugin_dir_url( __FILE__ ) );
define( 'DFB_CPT', 'dfb_book' );
define( 'DFB_PUBLIC_BASE', 'flipbook' );         // https://alanadi.com/flipbook/<slug>/
define( 'DFB_STUDIO_BASE', 'flipbook-studyo' );  // https://alanadi.com/flipbook-studyo/
define( 'DFB_PDFLIB_VER', '1.17.1' );             // pdf-lib (MIT): stüdyoda sayfa ekleme/sıralama
define( 'DFB_PDFLIB_SHA256', '0f9a5cad07941f0826586c94e089d89b918c46e5c17cf2d5a3c6f666e3bc694f' );
define( 'DFB_PDFLIB_SRI', 'sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI' );

require_once DFB_DIR . 'includes/storage.php';
require_once DFB_DIR . 'includes/rest.php';
require_once DFB_DIR . 'includes/public.php';
require_once DFB_DIR . 'includes/studio.php';
require_once DFB_DIR . 'includes/admin.php';

function dfb_register_cpt() {
	register_post_type(
		DFB_CPT,
		array(
			'label'           => 'Flipbook',
			'public'          => false,
			'show_ui'         => false,
			'show_in_rest'    => false,
			'rewrite'         => false,
			'query_var'       => false,
			'supports'        => array( 'title', 'author' ),
			'capability_type' => 'post',
			'map_meta_cap'    => true,
		)
	);
}
add_action( 'init', 'dfb_register_cpt' );

function dfb_rewrite() {
	add_rewrite_rule( '^' . DFB_PUBLIC_BASE . '/([^/]+)/?$', 'index.php?dfb_book=$matches[1]', 'top' );
	add_rewrite_rule( '^' . DFB_STUDIO_BASE . '/?$', 'index.php?dfb_studio=1', 'top' );
}
add_action( 'init', 'dfb_rewrite' );

add_filter(
	'query_vars',
	function ( $vars ) {
		$vars[] = 'dfb_book';
		$vars[] = 'dfb_studio';
		return $vars;
	}
);

function dfb_activate() {
	dfb_register_cpt();
	dfb_rewrite();
	flush_rewrite_rules();
	dfb_ensure_base_dir();
	update_option( 'dfb_version', DFB_VERSION );
}
register_activation_hook( __FILE__, 'dfb_activate' );

function dfb_deactivate() {
	flush_rewrite_rules();
}
register_deactivation_hook( __FILE__, 'dfb_deactivate' );

/** Sürüm değiştiğinde (eklenti güncellemesi) kuralları yenile ve mevcut klasörleri koru. */
add_action(
	'init',
	function () {
		if ( get_option( 'dfb_version' ) === DFB_VERSION ) {
			return;
		}
		flush_rewrite_rules();
		dfb_ensure_base_dir();
		foreach ( glob( dfb_base_dir() . '/*', GLOB_ONLYDIR ) ?: array() as $d ) {
			dfb_protect_book_dir( $d );
			// Çevrimdışı index.html için kitap klasöründeki oynatıcı kopyasını güncelle.
			if ( is_dir( $d . '/assets' ) ) {
				foreach ( array( 'player.js', 'player.css', 'page-flip.js' ) as $f ) {
					@copy( DFB_DIR . 'player/' . $f, $d . '/assets/' . $f ); // phpcs:ignore
				}
			}
		}
		update_option( 'dfb_version', DFB_VERSION );
		delete_transient( 'dfb_pdflib_try' );
		dfb_ensure_pdflib();
	},
	20
);

/** pdf-lib'i yükleme klasörüne indirir (eklenti güncellemelerinde silinmez); karma doğrulanır. */
function dfb_pdflib_path() {
	return dfb_base_dir() . '/_lib/pdf-lib-' . DFB_PDFLIB_VER . '.min.js';
}
function dfb_pdflib_url() {
	return dfb_base_url() . '/_lib/pdf-lib-' . DFB_PDFLIB_VER . '.min.js';
}
function dfb_pdflib_cdn() {
	return 'https://cdn.jsdelivr.net/npm/pdf-lib@' . DFB_PDFLIB_VER . '/dist/pdf-lib.min.js';
}
function dfb_ensure_pdflib() {
	$file = dfb_pdflib_path();
	if ( file_exists( $file ) ) {
		return true;
	}
	if ( get_transient( 'dfb_pdflib_try' ) ) {
		return false;
	}
	set_transient( 'dfb_pdflib_try', 1, HOUR_IN_SECONDS );
	$urls = array( dfb_pdflib_cdn(), 'https://unpkg.com/pdf-lib@' . DFB_PDFLIB_VER . '/dist/pdf-lib.min.js' );
	foreach ( $urls as $url ) {
		$res = wp_remote_get( $url, array( 'timeout' => 25 ) );
		if ( is_wp_error( $res ) || 200 !== (int) wp_remote_retrieve_response_code( $res ) ) {
			continue;
		}
		$body = wp_remote_retrieve_body( $res );
		if ( hash_equals( DFB_PDFLIB_SHA256, hash( 'sha256', $body ) ) ) {
			wp_mkdir_p( dirname( $file ) );
			return false !== file_put_contents( $file, $body ); // phpcs:ignore
		}
	}
	return false;
}

/** Yetki: flipbook oluşturmak/yönetmek için dosya yükleme yetkisi gerekir (Yazar ve üstü). */
function dfb_can_manage() {
	return current_user_can( 'upload_files' );
}
