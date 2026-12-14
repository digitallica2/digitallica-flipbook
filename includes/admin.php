<?php
/**
 * wp-admin: yalnızca Flipbook Stüdyo'ya giden bir menü bağlantısı.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action( 'admin_menu', 'dfb_admin_menu' );

function dfb_admin_menu() {
	$icon = 'data:image/svg+xml;base64,' . base64_encode( '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2" stroke-linejoin="round"><path d="M12 6.5C10 5 7 4.5 3 5v13c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V5c-4-.5-7 0-9 1.5zM12 6.5V19"/></svg>' ); // phpcs:ignore
	add_menu_page( 'Flipbook Stüdyo', 'Flipbook', 'upload_files', 'dfb', 'dfb_page_redirect', $icon, 11 );
}

/** Menüye tıklanınca doğrudan stüdyoya gider. */
add_action(
	'admin_init',
	function () {
		if ( isset( $_GET['page'] ) && in_array( $_GET['page'], array( 'dfb', 'dfb-new' ), true ) && dfb_can_manage() ) { // phpcs:ignore
			wp_safe_redirect( dfb_studio_url() );
			exit;
		}
	}
);

function dfb_page_redirect() {
	echo '<div class="wrap"><h1>Flipbook Stüdyo</h1><p><a class="button button-primary button-hero" href="' . esc_url( dfb_studio_url() ) . '">Flipbook Stüdyo\'yu aç</a></p></div>';
}

/** Yönetim çubuğuna kısayol. */
add_action(
	'admin_bar_menu',
	function ( $bar ) {
		if ( ! dfb_can_manage() ) {
			return;
		}
		$bar->add_node(
			array(
				'id'    => 'dfb-studio',
				'title' => 'Flipbook Stüdyo',
				'href'  => dfb_studio_url(),
			)
		);
	},
	80
);
