<?php
/**
 * REST uçları: /wp-json/dfb/v1/...
 * Tümü oturum açmış ve dosya yükleme yetkisi olan kullanıcıya açıktır (wp_rest nonce ile).
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action( 'rest_api_init', 'dfb_register_routes' );

function dfb_register_routes() {
	$ns  = 'dfb/v1';
	$id  = '/books/(?P<id>\d+)';
	$can = 'dfb_rest_can_edit';

	register_rest_route(
		$ns,
		'/books',
		array(
			array(
				'methods'             => 'GET',
				'callback'            => 'dfb_rest_list',
				'permission_callback' => 'dfb_can_manage',
			),
			array(
				'methods'             => 'POST',
				'callback'            => 'dfb_rest_create',
				'permission_callback' => 'dfb_can_manage',
			),
		)
	);
	register_rest_route(
		$ns,
		$id,
		array(
			array(
				'methods'             => 'GET',
				'callback'            => 'dfb_rest_get',
				'permission_callback' => $can,
			),
			array(
				'methods'             => 'DELETE',
				'callback'            => 'dfb_rest_delete',
				'permission_callback' => 'dfb_rest_can_delete',
			),
		)
	);
	register_rest_route(
		$ns,
		'/folders',
		array(
			array(
				'methods'             => 'GET',
				'callback'            => 'dfb_rest_folders',
				'permission_callback' => 'dfb_can_manage',
			),
			array(
				'methods'             => 'POST',
				'callback'            => 'dfb_rest_folder_save',
				'permission_callback' => 'dfb_can_manage',
			),
		)
	);
	register_rest_route(
		$ns,
		'/folders/(?P<fid>[a-z0-9]{1,20})',
		array(
			array(
				'methods'             => 'DELETE',
				'callback'            => 'dfb_rest_folder_delete',
				'permission_callback' => 'dfb_can_manage',
			),
		)
	);
	register_rest_route(
		$ns,
		'/move',
		array(
			array(
				'methods'             => 'POST',
				'callback'            => 'dfb_rest_move',
				'permission_callback' => 'dfb_can_manage',
			),
		)
	);
	$routes = array(
		'/clone'    => array( 'POST', 'dfb_rest_clone' ),
		'/file'     => array( 'POST', 'dfb_rest_file' ),
		'/finalize' => array( 'POST', 'dfb_rest_publish' ),
		'/publish'  => array( 'POST', 'dfb_rest_publish' ),
		'/draft'    => array( 'POST', 'dfb_rest_draft' ),
		'/active'   => array( 'POST', 'dfb_rest_active' ),
		'/scorm'    => array( 'POST', 'dfb_rest_scorm' ),
		'/source'   => array( 'GET', 'dfb_rest_source' ),
		'/data'     => array( 'GET', 'dfb_rest_data' ),
	);
	foreach ( $routes as $path => $r ) {
		register_rest_route(
			$ns,
			$id . $path,
			array(
				'methods'             => $r[0],
				'callback'            => $r[1],
				'permission_callback' => $can,
			)
		);
	}
}

function dfb_rest_book( $request ) {
	$post = get_post( (int) $request['id'] );
	return ( $post && DFB_CPT === $post->post_type ) ? $post : null;
}

function dfb_rest_can_edit( $request ) {
	$post = dfb_rest_book( $request );
	return $post && dfb_can_manage() && current_user_can( 'edit_post', $post->ID );
}

function dfb_rest_can_delete( $request ) {
	$post = dfb_rest_book( $request );
	return $post && dfb_can_manage() && current_user_can( 'delete_post', $post->ID );
}

function dfb_book_dir_for( $post ) {
	return dfb_book_dir( get_post_meta( $post->ID, '_dfb_slug', true ) );
}

/* ---------------- liste / oku ---------------- */
function dfb_rest_list() {
	$args = array(
		'post_type'      => DFB_CPT,
		'post_status'    => array( 'publish', 'draft' ),
		'posts_per_page' => 500,
		'orderby'        => 'modified',
		'order'          => 'DESC',
	);
	if ( ! current_user_can( 'edit_others_posts' ) ) {
		$args['author'] = get_current_user_id();
	}
	return array_values( array_filter( array_map( 'dfb_book_info', get_posts( $args ) ) ) );
}

function dfb_rest_get( WP_REST_Request $r ) {
	$post  = dfb_rest_book( $r );
	$dir   = dfb_book_dir_for( $post );
	$info  = dfb_book_info( $post );
	$proj  = null;
	$pfile = $dir . '/project.json';
	if ( file_exists( $pfile ) ) {
		$proj = json_decode( file_get_contents( $pfile ), true ); // phpcs:ignore
	}
	$draft             = json_decode( (string) get_post_meta( $post->ID, '_dfb_draft', true ), true );
	$info['project']   = is_array( $proj ) ? $proj : null;
	$info['data']      = dfb_read_published_data( $dir );
	$info['draft']     = is_array( $draft ) ? $draft : null;
	$info['has_draft_pdf'] = file_exists( $dir . '/draft/source.pdf' );
	$info['has_pdf']   = file_exists( $dir . '/source.pdf' );
	return $info;
}

function dfb_rest_data( WP_REST_Request $r ) {
	$dir  = dfb_book_dir_for( dfb_rest_book( $r ) );
	$data = dfb_read_published_data( $dir );
	if ( ! $data ) {
		return new WP_Error( 'dfb_nodata', 'Bu flipbook henüz yayınlanmamış.', array( 'status' => 404 ) );
	}
	$search = dfb_read_search( $dir );
	if ( $search ) {
		$data['_search'] = $search;
	}
	return $data;
}

/** Kaynak PDF'i (yayındaki ya da taslaktaki) yetkili kullanıcıya gönderir. */
function dfb_rest_source( WP_REST_Request $r ) {
	$dir  = dfb_book_dir_for( dfb_rest_book( $r ) );
	$file = $r->get_param( 'draft' ) ? $dir . '/draft/source.pdf' : $dir . '/source.pdf';
	if ( ! file_exists( $file ) ) {
		return new WP_Error( 'dfb_nopdf', 'Kaynak PDF bulunamadı.', array( 'status' => 404 ) );
	}
	while ( ob_get_level() ) {
		ob_end_clean();
	}
	nocache_headers();
	header( 'Content-Type: application/pdf' );
	header( 'Content-Length: ' . filesize( $file ) );
	header( 'X-Content-Type-Options: nosniff' );
	readfile( $file ); // phpcs:ignore
	exit;
}

/* ---------------- oluştur ---------------- */
function dfb_rest_create( WP_REST_Request $r ) {
	$title = sanitize_text_field( (string) $r->get_param( 'title' ) );
	if ( '' === $title ) {
		return new WP_Error( 'dfb_title', 'Başlık gerekli.', array( 'status' => 400 ) );
	}
	$slug = (string) $r->get_param( 'slug' );
	if ( '' === dfb_clean_slug( $slug ) ) {
		$slug = $title;
	}
	if ( $r->get_param( 'private_link' ) ) {
		$slug = dfb_clean_slug( $slug ) . '-' . strtolower( wp_generate_password( 6, false, false ) );
	}
	$slug = dfb_unique_slug( $slug );

	$base = dfb_ensure_base_dir();
	$dir  = $base . '/' . $slug;
	if ( ! wp_mkdir_p( $dir ) ) {
		return new WP_Error( 'dfb_dir', 'Sunucuda klasör oluşturulamadı.', array( 'status' => 500 ) );
	}
	dfb_protect_book_dir( $dir );

	$id = wp_insert_post(
		array(
			'post_type'   => DFB_CPT,
			'post_title'  => $title,
			'post_status' => 'draft',
			'post_author' => get_current_user_id(),
		),
		true
	);
	if ( is_wp_error( $id ) ) {
		return $id;
	}
	update_post_meta( $id, '_dfb_slug', $slug );
	update_post_meta( $id, '_dfb_active', '1' );
	$folder = preg_replace( '/[^a-z0-9]/', '', (string) $r->get_param( 'folder' ) );
	if ( $folder && dfb_folder_exists( $folder ) ) {
		update_post_meta( $id, '_dfb_folder', $folder );
	}

	return array(
		'id'         => $id,
		'slug'       => $slug,
		'url'        => dfb_public_url( $slug ),
		'files_url'  => dfb_book_files_url( $slug ),
		'max_upload' => (int) wp_max_upload_size(),
	);
}

/* ---------------- klasörler ---------------- */
function dfb_rest_folders() {
	return dfb_get_folders();
}

/** Yeni klasör ({name}) ya da yeniden adlandırma ({id, name}). */
function dfb_rest_folder_save( WP_REST_Request $r ) {
	$name = trim( sanitize_text_field( (string) $r->get_param( 'name' ) ) );
	$name = mb_substr( $name, 0, 80 );
	if ( '' === $name ) {
		return new WP_Error( 'dfb_folder', 'Klasör adı gerekli.', array( 'status' => 400 ) );
	}
	$folders = dfb_get_folders();
	$id      = preg_replace( '/[^a-z0-9]/', '', (string) $r->get_param( 'id' ) );
	foreach ( $folders as $f ) {
		if ( $f['id'] !== $id && mb_strtolower( $f['name'] ) === mb_strtolower( $name ) ) {
			return new WP_Error( 'dfb_folder', 'Bu adda bir klasör zaten var.', array( 'status' => 400 ) );
		}
	}
	if ( $id ) {
		$found = false;
		foreach ( $folders as &$f ) {
			if ( $f['id'] === $id ) {
				$f['name'] = $name;
				$found     = true;
			}
		}
		unset( $f );
		if ( ! $found ) {
			return new WP_Error( 'dfb_folder', 'Klasör bulunamadı.', array( 'status' => 404 ) );
		}
	} else {
		if ( count( $folders ) >= 300 ) {
			return new WP_Error( 'dfb_folder', 'Çok fazla klasör.', array( 'status' => 400 ) );
		}
		$id        = 'f' . base_convert( (string) time(), 10, 36 ) . strtolower( wp_generate_password( 4, false, false ) );
		$folders[] = array(
			'id'   => $id,
			'name' => $name,
		);
	}
	dfb_save_folders( $folders );
	return array(
		'id'      => $id,
		'folders' => dfb_get_folders(),
	);
}

/** Klasörü siler; içindeki flipbooklar "Klasörsüz"e döner (silinmez). */
function dfb_rest_folder_delete( WP_REST_Request $r ) {
	$id      = (string) $r['fid'];
	$folders = array_filter( dfb_get_folders(), function ( $f ) use ( $id ) {
		return $f['id'] !== $id;
	} );
	dfb_save_folders( $folders );
	$posts = get_posts(
		array(
			'post_type'      => DFB_CPT,
			'post_status'    => 'any',
			'posts_per_page' => -1,
			'fields'         => 'ids',
			'meta_key'       => '_dfb_folder', // phpcs:ignore
			'meta_value'     => $id, // phpcs:ignore
		)
	);
	foreach ( $posts as $pid ) {
		delete_post_meta( $pid, '_dfb_folder' );
	}
	return array( 'folders' => dfb_get_folders() );
}

/** {ids:[...], folder:''|id} — flipbookları klasöre taşır. */
function dfb_rest_move( WP_REST_Request $r ) {
	$folder = preg_replace( '/[^a-z0-9]/', '', (string) $r->get_param( 'folder' ) );
	if ( $folder && ! dfb_folder_exists( $folder ) ) {
		return new WP_Error( 'dfb_folder', 'Klasör bulunamadı.', array( 'status' => 404 ) );
	}
	$moved = array();
	foreach ( array_slice( (array) $r->get_param( 'ids' ), 0, 500 ) as $pid ) {
		$post = get_post( (int) $pid );
		if ( ! $post || DFB_CPT !== $post->post_type || ! current_user_can( 'edit_post', $post->ID ) ) {
			continue;
		}
		if ( $folder ) {
			update_post_meta( $post->ID, '_dfb_folder', $folder );
		} else {
			delete_post_meta( $post->ID, '_dfb_folder' );
		}
		$moved[] = $post->ID;
	}
	return array(
		'moved'  => $moved,
		'folder' => $folder,
	);
}

/* ---------------- klonlama ---------------- */
function dfb_rest_clone( WP_REST_Request $r ) {
	$src   = dfb_rest_book( $r );
	$sdir  = dfb_book_dir_for( $src );
	$title = sanitize_text_field( (string) $r->get_param( 'title' ) );
	if ( '' === $title ) {
		$title = $src->post_title . ' (kopya)';
	}
	$slug = (string) $r->get_param( 'slug' );
	if ( '' === dfb_clean_slug( $slug ) ) {
		$slug = $title;
	}
	if ( $r->get_param( 'private_link' ) ) {
		$slug = dfb_clean_slug( $slug ) . '-' . strtolower( wp_generate_password( 6, false, false ) );
	}
	$slug = dfb_unique_slug( $slug );
	$base = dfb_ensure_base_dir();
	$dir  = $base . '/' . $slug;
	if ( file_exists( $dir ) ) {
		return new WP_Error( 'dfb_dir', 'Hedef klasör zaten var.', array( 'status' => 400 ) );
	}
	if ( ! dfb_copy_dir( $sdir, $dir ) ) {
		if ( is_dir( $dir ) ) {
			dfb_rrmdir( $dir );
		}
		return new WP_Error( 'dfb_copy', 'Dosyalar kopyalanamadı (sunucu alanı yetersiz olabilir).', array( 'status' => 500 ) );
	}
	$id = wp_insert_post(
		array(
			'post_type'   => DFB_CPT,
			'post_title'  => $title,
			'post_status' => $src->post_status,
			'post_author' => get_current_user_id(),
		),
		true
	);
	if ( is_wp_error( $id ) ) {
		dfb_rrmdir( $dir );
		return $id;
	}
	update_post_meta( $id, '_dfb_slug', $slug );
	foreach ( array( '_dfb_prefix', '_dfb_pages', '_dfb_links', '_dfb_items', '_dfb_settings', '_dfb_draft', '_dfb_draft_at', '_dfb_draft_changes', '_dfb_folder', '_dfb_size' ) as $k ) {
		$v = get_post_meta( $src->ID, $k, true );
		if ( '' !== $v && null !== $v ) {
			update_post_meta( $id, $k, wp_slash( $v ) );
		}
	}
	$folder = $r->get_param( 'folder' );
	if ( null !== $folder ) {
		$folder = preg_replace( '/[^a-z0-9]/', '', (string) $folder );
		if ( $folder && dfb_folder_exists( $folder ) ) {
			update_post_meta( $id, '_dfb_folder', $folder );
		} else {
			delete_post_meta( $id, '_dfb_folder' );
		}
	}
	if ( 'publish' === $src->post_status ) {
		update_post_meta( $id, '_dfb_published_at', time() );
	}

	// Kopya yeni başlıkla, aktif olarak yayında.
	$active = true;
	update_post_meta( $id, '_dfb_active', '1' );
	dfb_apply_active_files( $dir, $active );
	$data = dfb_read_published_data( $dir );
	if ( $data ) {
		$data['title'] = $title;
		foreach ( array( 'data.js', 'data.js.off' ) as $f ) {
			if ( file_exists( $dir . '/' . $f ) ) {
				@unlink( $dir . '/' . $f ); // phpcs:ignore
			}
		}
		file_put_contents( $dir . '/data.js', 'window.FLIPBOOK_DATA = ' . wp_json_encode( $data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP ) . ";\n" ); // phpcs:ignore
		$settings = json_decode( (string) get_post_meta( $id, '_dfb_settings', true ), true );
		foreach ( array( 'index.html', 'index.html.off' ) as $f ) {
			if ( file_exists( $dir . '/' . $f ) ) {
				@unlink( $dir . '/' . $f ); // phpcs:ignore
			}
		}
		file_put_contents( $dir . '/index.html', dfb_standalone_index( $title, ! empty( $settings['noindex'] ) ) ); // phpcs:ignore
	}
	$pfile = $dir . '/project.json';
	if ( file_exists( $pfile ) ) {
		$proj = json_decode( file_get_contents( $pfile ), true ); // phpcs:ignore
		if ( is_array( $proj ) ) {
			$proj['title'] = $title;
			file_put_contents( $pfile, wp_json_encode( $proj, JSON_UNESCAPED_UNICODE ) ); // phpcs:ignore
		}
	}
	$draft = json_decode( (string) get_post_meta( $id, '_dfb_draft', true ), true );
	if ( is_array( $draft ) ) {
		$draft['title'] = $title;
		update_post_meta( $id, '_dfb_draft', wp_slash( wp_json_encode( $draft, JSON_UNESCAPED_UNICODE ) ) );
	}
	dfb_protect_book_dir( $dir );
	return dfb_book_info( $id );
}

/* ---------------- dosya yükleme (parça parça) ---------------- */
function dfb_allowed_file_exts() {
	return array( 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'zip', 'txt', 'csv', 'jpg', 'jpeg', 'png', 'gif', 'webp', 'mp4', 'webm', 'm4v', 'mov', 'mp3', 'm4a', 'wav', 'ogg' );
}

function dfb_allowed_path( $path ) {
	if ( preg_match( '#^(v\d{1,16}/)?(pages/\d{3,4}\.(webp|jpg)|thumbs/\d{3,4}\.jpg)$#', $path ) ) {
		return 'page';
	}
	if ( in_array( $path, array( 'cover.jpg', 'source.pdf', 'draft/source.pdf' ), true ) ) {
		return $path;
	}
	if ( preg_match( '#^files/[A-Za-z0-9][A-Za-z0-9._-]{0,119}$#', $path ) && false === strpos( $path, '..' ) ) {
		$ext = strtolower( pathinfo( $path, PATHINFO_EXTENSION ) );
		return in_array( $ext, dfb_allowed_file_exts(), true ) ? 'file' : false;
	}
	return false;
}

function dfb_rest_file( WP_REST_Request $r ) {
	$post = dfb_rest_book( $r );
	$dir  = dfb_book_dir_for( $post );
	$path = (string) $r->get_param( 'path' );
	$kind = dfb_allowed_path( $path );
	if ( ! $dir || ! $kind ) {
		return new WP_Error( 'dfb_path', 'Bu dosya türü yüklenemez: ' . basename( $path ), array( 'status' => 400 ) );
	}
	$offset = max( 0, (int) $r->get_param( 'offset' ) );
	$total  = max( 0, (int) $r->get_param( 'total' ) );
	$limit  = in_array( $kind, array( 'source.pdf', 'draft/source.pdf' ), true ) ? 600 * MB_IN_BYTES : ( 'file' === $kind ? 500 * MB_IN_BYTES : 25 * MB_IN_BYTES );
	if ( $total <= 0 || $total > $limit ) {
		return new WP_Error( 'dfb_size', 'Dosya boyutu geçersiz ya da çok büyük.', array( 'status' => 400 ) );
	}
	$files = $r->get_file_params();
	if ( empty( $files['file'] ) || ! empty( $files['file']['error'] ) || ! is_uploaded_file( $files['file']['tmp_name'] ) ) {
		$err = empty( $files['file'] ) ? -1 : (int) $files['file']['error'];
		return new WP_Error( 'dfb_upload', 'Dosya parçası alınamadı (hata ' . $err . '). Sunucu yükleme limitini kontrol edin.', array( 'status' => 400 ) );
	}

	$target = $dir . '/' . $path;
	$part   = $target . '.part';
	wp_mkdir_p( dirname( $target ) );
	dfb_protect_book_dir( $dir );
	$current = file_exists( $part ) ? filesize( $part ) : 0;
	if ( 0 === $offset ) {
		$current = 0;
	} elseif ( $current !== $offset ) {
		return new WP_Error( 'dfb_offset', 'Parça sırası uyuşmuyor.', array( 'status' => 409, 'expected' => $current ) );
	}
	$chunk = file_get_contents( $files['file']['tmp_name'] ); // phpcs:ignore
	if ( false === $chunk ) {
		return new WP_Error( 'dfb_read', 'Parça okunamadı.', array( 'status' => 500 ) );
	}
	if ( false === file_put_contents( $part, $chunk, 0 === $offset ? 0 : FILE_APPEND ) ) { // phpcs:ignore
		return new WP_Error( 'dfb_write', 'Dosya yazılamadı. Klasör izinlerini kontrol edin.', array( 'status' => 500 ) );
	}
	clearstatcache( true, $part );
	$size = filesize( $part );
	if ( $size > $total ) {
		@unlink( $part ); // phpcs:ignore
		return new WP_Error( 'dfb_size', 'Dosya beklenenden büyük.', array( 'status' => 400 ) );
	}
	if ( $size < $total ) {
		return array( 'received' => $size, 'done' => false );
	}
	if ( ! dfb_validate_file( $part, $path, $kind ) ) {
		@unlink( $part ); // phpcs:ignore
		return new WP_Error( 'dfb_type', 'Dosya içeriği uzantısıyla uyuşmuyor: ' . basename( $path ), array( 'status' => 400 ) );
	}
	if ( file_exists( $target ) ) {
		@unlink( $target ); // phpcs:ignore
	}
	rename( $part, $target );
	return array(
		'received' => $size,
		'done'     => true,
		'path'     => $path,
		'url'      => 'file' === $kind ? dfb_book_files_url( get_post_meta( $post->ID, '_dfb_slug', true ) ) . $path : null,
	);
}

function dfb_validate_file( $file, $path, $kind ) {
	$fh   = fopen( $file, 'rb' ); // phpcs:ignore
	$head = $fh ? fread( $fh, 64 ) : ''; // phpcs:ignore
	if ( $fh ) {
		fclose( $fh ); // phpcs:ignore
	}
	$ext = strtolower( pathinfo( $path, PATHINFO_EXTENSION ) );
	if ( 'pdf' === $ext ) {
		return 0 === strpos( $head, '%PDF' );
	}
	if ( 'jpg' === $ext || 'jpeg' === $ext ) {
		return "\xFF\xD8\xFF" === substr( $head, 0, 3 );
	}
	if ( 'webp' === $ext ) {
		return 'RIFF' === substr( $head, 0, 4 ) && 'WEBP' === substr( $head, 8, 4 );
	}
	if ( 'file' !== $kind ) {
		return false;
	}
	// Ek dosyalar: içerik, HTML/PHP/betik olmamalı.
	$lower = strtolower( $head );
	foreach ( array( '<?php', '<script', '<html', '<!doctype', '<svg' ) as $bad ) {
		if ( false !== strpos( $lower, $bad ) ) {
			return false;
		}
	}
	if ( 'png' === $ext ) {
		return "\x89PNG" === substr( $head, 0, 4 );
	}
	if ( 'gif' === $ext ) {
		return 'GIF8' === substr( $head, 0, 4 );
	}
	if ( in_array( $ext, array( 'docx', 'xlsx', 'pptx', 'zip' ), true ) ) {
		return 'PK' === substr( $head, 0, 2 );
	}
	return true;
}

/* ---------------- taslak ---------------- */
function dfb_rest_draft( WP_REST_Request $r ) {
	$post = dfb_rest_book( $r );
	$dir  = dfb_book_dir_for( $post );
	$in   = $r->get_json_params();
	if ( ! empty( $in['discard'] ) ) {
		delete_post_meta( $post->ID, '_dfb_draft' );
		delete_post_meta( $post->ID, '_dfb_draft_at' );
		delete_post_meta( $post->ID, '_dfb_draft_changes' );
		if ( file_exists( $dir . '/draft/source.pdf' ) ) {
			@unlink( $dir . '/draft/source.pdf' ); // phpcs:ignore
		}
		return array( 'discarded' => true );
	}
	$draft = $in['draft'] ?? null;
	if ( ! is_array( $draft ) ) {
		return new WP_Error( 'dfb_draft', 'Taslak verisi eksik.', array( 'status' => 400 ) );
	}
	$json = wp_json_encode( $draft, JSON_UNESCAPED_UNICODE );
	if ( ! $json || strlen( $json ) > 4 * MB_IN_BYTES ) {
		return new WP_Error( 'dfb_draft', 'Taslak çok büyük.', array( 'status' => 400 ) );
	}
	update_post_meta( $post->ID, '_dfb_draft', wp_slash( $json ) );
	update_post_meta( $post->ID, '_dfb_draft_at', time() );
	update_post_meta( $post->ID, '_dfb_draft_changes', max( 0, (int) ( $in['changes'] ?? 0 ) ) );
	return array( 'saved_at' => time() );
}

/* ---------------- aktif / pasif ---------------- */
function dfb_rest_active( WP_REST_Request $r ) {
	$post   = dfb_rest_book( $r );
	$active = (bool) $r->get_param( 'active' );
	update_post_meta( $post->ID, '_dfb_active', $active ? '1' : '0' );
	dfb_apply_active_files( dfb_book_dir_for( $post ), $active );
	return dfb_book_info( $post->ID );
}

function dfb_rest_scorm( WP_REST_Request $r ) {
	$post = dfb_rest_book( $r );
	update_post_meta( $post->ID, '_dfb_scorm_count', (int) get_post_meta( $post->ID, '_dfb_scorm_count', true ) + 1 );
	update_post_meta( $post->ID, '_dfb_scorm_at', time() );
	return dfb_book_info( $post->ID );
}

/* ---------------- temizleme ---------------- */
function dfb_clamp01( $v ) {
	$v = (float) $v;
	return max( 0, min( 1, round( $v, 5 ) ) );
}

function dfb_clean_file_ref( $path, $dir ) {
	$path = (string) $path;
	return ( 'file' === dfb_allowed_path( $path ) && file_exists( $dir . '/' . $path ) ) ? $path : '';
}

function dfb_sanitize_rect( $l ) {
	$o = array(
		'x' => dfb_clamp01( $l['x'] ?? 0 ),
		'y' => dfb_clamp01( $l['y'] ?? 0 ),
		'w' => dfb_clamp01( $l['w'] ?? 0 ),
		'h' => dfb_clamp01( $l['h'] ?? 0 ),
	);
	return ( $o['w'] > 0 && $o['h'] > 0 ) ? $o : null;
}

function dfb_sanitize_link( $l, $num_pages, $dir ) {
	if ( ! is_array( $l ) ) {
		return null;
	}
	$o = dfb_sanitize_rect( $l );
	if ( ! $o ) {
		return null;
	}
	$type = (string) ( $l['type'] ?? '' );
	switch ( $type ) {
		case 'page':
			$p = (int) ( $l['page'] ?? 0 );
			if ( $p < 1 || $p > $num_pages ) {
				return null;
			}
			$o['page'] = $p;
			break;
		case 'url':
			$u = esc_url_raw( (string) ( $l['url'] ?? '' ), array( 'http', 'https' ) );
			if ( ! $u ) {
				return null;
			}
			$o['url'] = $u;
			break;
		case 'email':
			$e = sanitize_email( (string) ( $l['email'] ?? '' ) );
			if ( ! $e ) {
				return null;
			}
			$o['email'] = $e;
			if ( ! empty( $l['subject'] ) ) {
				$o['subject'] = sanitize_text_field( $l['subject'] );
			}
			break;
		case 'phone':
			$ph = preg_replace( '/[^\d+ ()-]/', '', (string) ( $l['phone'] ?? '' ) );
			if ( strlen( preg_replace( '/\D/', '', $ph ) ) < 3 ) {
				return null;
			}
			$o['phone'] = $ph;
			break;
		case 'file':
			$f = dfb_clean_file_ref( $l['file'] ?? '', $dir );
			if ( ! $f ) {
				return null;
			}
			$o['file']     = $f;
			$o['fileName'] = sanitize_file_name( (string) ( $l['fileName'] ?? basename( $f ) ) );
			break;
		default:
			return null;
	}
	$o = array( 'type' => $type ) + $o;
	if ( ! empty( $l['title'] ) ) {
		$o['title'] = sanitize_text_field( $l['title'] );
	}
	return $o;
}

function dfb_sanitize_media( $m, $dir ) {
	if ( ! is_array( $m ) ) {
		return null;
	}
	$o = dfb_sanitize_rect( $m );
	if ( ! $o ) {
		return null;
	}
	$type = (string) ( $m['type'] ?? '' );
	if ( 'video' === $type ) {
		$src = (string) ( $m['src'] ?? '' );
		if ( 'youtube' === $src && preg_match( '/^[A-Za-z0-9_-]{6,20}$/', (string) ( $m['vid'] ?? '' ) ) ) {
			$o['src'] = 'youtube';
			$o['vid'] = $m['vid'];
		} elseif ( 'vimeo' === $src && preg_match( '/^\d{3,15}$/', (string) ( $m['vid'] ?? '' ) ) ) {
			$o['src'] = 'vimeo';
			$o['vid'] = $m['vid'];
		} elseif ( 'file' === $src && ( $f = dfb_clean_file_ref( $m['file'] ?? '', $dir ) ) ) { // phpcs:ignore
			$o['src']  = 'file';
			$o['file'] = $f;
		} else {
			return null;
		}
		$o['mode']     = ( 'popup' === ( $m['mode'] ?? '' ) ) ? 'popup' : 'inline';
		$o['autoplay'] = ! empty( $m['autoplay'] );
		$o['loop']     = ! empty( $m['loop'] );
		$o['controls'] = ! array_key_exists( 'controls', $m ) || ! empty( $m['controls'] );
	} elseif ( 'audio' === $type ) {
		$f = dfb_clean_file_ref( $m['file'] ?? '', $dir );
		if ( ! $f ) {
			return null;
		}
		$o['file'] = $f;
		$o['mode'] = ( 'area' === ( $m['mode'] ?? '' ) ) ? 'area' : 'button';
	} elseif ( 'image' === $type ) {
		$f = dfb_clean_file_ref( $m['file'] ?? '', $dir );
		if ( ! $f ) {
			return null;
		}
		$o['file'] = $f;
		$o['icon'] = ! empty( $m['icon'] );
		$o['mode'] = ( 'show' === ( $m['mode'] ?? '' ) ) ? 'show' : 'area';
		if ( 'show' === $o['mode'] ) {
			if ( 'cover' === ( $m['fit'] ?? '' ) ) {
				$o['fit'] = 'cover';
			}
			if ( ! empty( $m['nozoom'] ) ) {
				$o['nozoom'] = true;
				$o['icon']   = false;
			}
		}
		if ( ! empty( $m['caption'] ) ) {
			$o['caption'] = sanitize_text_field( $m['caption'] );
		}
	} else {
		return null;
	}
	$o = array( 'type' => $type ) + $o;
	if ( ! empty( $m['title'] ) ) {
		$o['title'] = sanitize_text_field( $m['title'] );
	}
	return $o;
}

function dfb_sanitize_settings( $s ) {
	$s  = is_array( $s ) ? $s : array();
	$bg = (string) ( $s['bg'] ?? '' );
	return array(
		'showCover'  => ! array_key_exists( 'showCover', $s ) || ! empty( $s['showCover'] ),
		'singlePage' => ! empty( $s['singlePage'] ),
		'sound'      => ! array_key_exists( 'sound', $s ) || ! empty( $s['sound'] ),
		'linkHover'  => ! empty( $s['linkHover'] ),
		'noindex'    => ! array_key_exists( 'noindex', $s ) || ! empty( $s['noindex'] ),
		'bg'         => preg_match( '/^[#a-zA-Z0-9(),.%\s-]{1,160}$/', $bg ) ? $bg : '',
		'quality'    => in_array( $s['quality'] ?? '', array( 'standard', 'high', 'max' ), true ) ? $s['quality'] : 'high',
		'completion' => array(
			'mode'    => in_array( $s['completion']['mode'] ?? '', array( 'last', 'percent', 'open' ), true ) ? $s['completion']['mode'] : 'last',
			'percent' => max( 1, min( 100, (int) ( $s['completion']['percent'] ?? 80 ) ) ),
		),
	);
}

/* ---------------- yayınla (ilk yükleme ve sonraki yayınlar) ---------------- */
function dfb_rest_publish( WP_REST_Request $r ) {
	$post = dfb_rest_book( $r );
	$slug = get_post_meta( $post->ID, '_dfb_slug', true );
	$dir  = dfb_book_dir( $slug );
	$in   = $r->get_json_params();
	if ( ! is_array( $in ) || empty( $in['pages'] ) || ! is_array( $in['pages'] ) ) {
		return new WP_Error( 'dfb_data', 'Sayfa bilgisi eksik.', array( 'status' => 400 ) );
	}
	$n = count( $in['pages'] );
	if ( $n > 2000 ) {
		return new WP_Error( 'dfb_data', 'Çok fazla sayfa.', array( 'status' => 400 ) );
	}
	$old_prefix = (string) get_post_meta( $post->ID, '_dfb_prefix', true );
	$prefix     = $old_prefix;
	if ( isset( $in['prefix'] ) && null !== $in['prefix'] ) {
		$prefix = (string) $in['prefix'];
		if ( '' !== $prefix && ! preg_match( '#^v\d{1,16}/$#', $prefix ) ) {
			return new WP_Error( 'dfb_prefix', 'Geçersiz sürüm klasörü.', array( 'status' => 400 ) );
		}
	}

	$pages = array();
	$links_count = 0;
	$items_count = 0;
	foreach ( array_values( $in['pages'] ) as $i => $p ) {
		$num = str_pad( (string) ( $i + 1 ), 3, '0', STR_PAD_LEFT );
		$ext = ( isset( $p['ext'] ) && 'webp' === $p['ext'] ) ? 'webp' : 'jpg';
		$src = $prefix . 'pages/' . $num . '.' . $ext;
		$th  = $prefix . 'thumbs/' . $num . '.jpg';
		if ( ! file_exists( $dir . '/' . $src ) || ! file_exists( $dir . '/' . $th ) ) {
			return new WP_Error( 'dfb_missing', 'Sayfa ' . ( $i + 1 ) . ' sunucuya ulaşmamış. Lütfen tekrar deneyin.', array( 'status' => 400 ) );
		}
		$links = array();
		foreach ( (array) ( $p['links'] ?? array() ) as $l ) {
			$s = dfb_sanitize_link( $l, $n, $dir );
			if ( $s ) {
				$links[] = $s;
			}
		}
		$media = array();
		foreach ( (array) ( $p['media'] ?? array() ) as $m ) {
			$s = dfb_sanitize_media( $m, $dir );
			if ( $s ) {
				$media[] = $s;
			}
		}
		$links_count += count( $links );
		$items_count += count( $links ) + count( $media );
		$page         = array(
			'src'   => $src,
			'thumb' => $th,
			'w'     => max( 1, (int) ( $p['w'] ?? 595 ) ),
			'h'     => max( 1, (int) ( $p['h'] ?? 842 ) ),
			'links' => $links,
		);
		if ( $media ) {
			$page['media'] = $media;
		}
		$pages[] = $page;
	}

	$toc = array();
	foreach ( (array) ( $in['toc'] ?? array() ) as $t ) {
		$pg = (int) ( $t['page'] ?? 0 );
		$tt = sanitize_text_field( (string) ( $t['title'] ?? '' ) );
		if ( $pg >= 1 && $pg <= $n && '' !== $tt ) {
			$toc[] = array(
				'title' => $tt,
				'page'  => $pg,
				'level' => max( 0, min( 2, (int) ( $t['level'] ?? 0 ) ) ),
			);
		}
	}
	$settings = dfb_sanitize_settings( $in['settings'] ?? array() );
	$title    = sanitize_text_field( (string) ( $in['title'] ?? $post->post_title ) );
	if ( '' === $title ) {
		$title = $post->post_title;
	}

	// Taslaktaki yeni PDF sürümünü yayındaki kaynak yap.
	if ( ! empty( $in['pdf_from_draft'] ) && file_exists( $dir . '/draft/source.pdf' ) ) {
		if ( file_exists( $dir . '/source.pdf' ) ) {
			@unlink( $dir . '/source.pdf' ); // phpcs:ignore
		}
		rename( $dir . '/draft/source.pdf', $dir . '/source.pdf' );
	}

	// Doküman içi arama dizini: istemci gönderdiyse yaz, PDF değiştiyse ve gönderilmediyse kaldır.
	$search_json = null;
	if ( isset( $in['search'] ) && is_array( $in['search'] ) ) {
		$search_json = dfb_sanitize_search( $in['search'], $n );
	}
	$had_search = file_exists( $dir . '/search.js' ) || file_exists( $dir . '/search.js.off' );
	$keep_old   = ! isset( $in['search'] ) && empty( $in['pdf_from_draft'] ) && empty( $in['prefix'] ) && $had_search;

	$data = array(
		'title'     => $title,
		'pageW'     => $pages[0]['w'],
		'pageH'     => $pages[0]['h'],
		'pages'     => $pages,
		'toc'       => $toc,
		'settings'  => array(
			'showCover'  => $settings['showCover'],
			'singlePage' => $settings['singlePage'],
			'sound'      => $settings['sound'],
			'linkHover'  => $settings['linkHover'],
			'bg'         => $settings['bg'],
			'completion' => $settings['completion'],
		),
		'scorm'     => null,
		'search'    => ( $search_json || $keep_old ) ? 1 : 0,
		'generator' => 'Digitallica Flipbook ' . DFB_VERSION,
		'created'   => gmdate( 'c' ),
	);
	$json = wp_json_encode( $data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP );
	if ( ! $json ) {
		return new WP_Error( 'dfb_json', 'Veri kodlanamadı.', array( 'status' => 500 ) );
	}
	$active = dfb_is_active( $post->ID );
	foreach ( array( 'data.js', 'data.js.off', 'index.html', 'index.html.off' ) as $f ) {
		if ( file_exists( $dir . '/' . $f ) ) {
			@unlink( $dir . '/' . $f ); // phpcs:ignore
		}
	}
	file_put_contents( $dir . '/' . dfb_published_name( 'data.js', $active ), 'window.FLIPBOOK_DATA = ' . $json . ";\n" ); // phpcs:ignore
	if ( ! $keep_old ) {
		foreach ( array( 'search.js', 'search.js.off' ) as $f ) {
			if ( file_exists( $dir . '/' . $f ) ) {
				@unlink( $dir . '/' . $f ); // phpcs:ignore
			}
		}
		if ( $search_json ) {
			file_put_contents( $dir . '/' . dfb_published_name( 'search.js', $active ), 'window.FLIPBOOK_SEARCH = ' . $search_json . ";\n" ); // phpcs:ignore
		}
	}
	file_put_contents( $dir . '/' . dfb_published_name( 'index.html', $active ), dfb_standalone_index( $title, $settings['noindex'] ) ); // phpcs:ignore

	// Editör proje dosyası (taslak biçiminde).
	$project = is_array( $in['project'] ?? null ) ? $in['project'] : array();
	$project['app']      = 'digitallica-flipbook';
	$project['version']  = 2;
	$project['title']    = $title;
	$project['toc']      = $toc;
	$project['settings'] = $settings;
	file_put_contents( $dir . '/project.json', wp_json_encode( $project, JSON_UNESCAPED_UNICODE ) ); // phpcs:ignore

	// Oynatıcı dosyaları.
	wp_mkdir_p( $dir . '/assets' );
	foreach ( array( 'player.js', 'player.css', 'page-flip.js' ) as $f ) {
		copy( DFB_DIR . 'player/' . $f, $dir . '/assets/' . $f );
	}
	dfb_protect_book_dir( $dir );

	// Eski sayfa sürümünü ve kullanılmayan ek dosyaları temizle.
	if ( $prefix !== $old_prefix ) {
		if ( '' === $old_prefix ) {
			foreach ( array( 'pages', 'thumbs' ) as $d ) {
				if ( is_dir( $dir . '/' . $d ) ) {
					dfb_rrmdir( $dir . '/' . $d );
				}
			}
		} elseif ( is_dir( $dir . '/' . rtrim( $old_prefix, '/' ) ) ) {
			dfb_rrmdir( $dir . '/' . rtrim( $old_prefix, '/' ) );
		}
	}
	if ( is_dir( $dir . '/files' ) ) {
		$used = array();
		foreach ( $pages as $pg ) {
			foreach ( array_merge( $pg['links'], $pg['media'] ?? array() ) as $it ) {
				if ( ! empty( $it['file'] ) ) {
					$used[ $it['file'] ] = true;
				}
			}
		}
		foreach ( glob( $dir . '/files/*' ) ?: array() as $f ) {
			if ( empty( $used[ 'files/' . basename( $f ) ] ) ) {
				@unlink( $f ); // phpcs:ignore
			}
		}
	}
	foreach ( array( '', 'draft/', $prefix . 'pages/', $prefix . 'thumbs/', 'files/' ) as $sub ) {
		foreach ( glob( $dir . '/' . $sub . '*.part' ) ?: array() as $junk ) {
			@unlink( $junk ); // phpcs:ignore
		}
	}

	wp_update_post(
		array(
			'ID'          => $post->ID,
			'post_title'  => $title,
			'post_status' => 'publish',
		)
	);
	update_post_meta( $post->ID, '_dfb_prefix', $prefix );
	update_post_meta( $post->ID, '_dfb_pages', $n );
	update_post_meta( $post->ID, '_dfb_links', $links_count );
	update_post_meta( $post->ID, '_dfb_items', $items_count );
	update_post_meta( $post->ID, '_dfb_settings', wp_json_encode( $settings ) );
	update_post_meta( $post->ID, '_dfb_published_at', time() );
	delete_post_meta( $post->ID, '_dfb_draft' );
	delete_post_meta( $post->ID, '_dfb_draft_at' );
	delete_post_meta( $post->ID, '_dfb_draft_changes' );
	update_post_meta( $post->ID, '_dfb_size', dfb_dir_size( $dir ) );

	return dfb_book_info( $post->ID );
}

/**
 * Arama dizinini temizler: sayfa başına [metin, x, y, w, h, birleşik] öğeleri.
 * Geçerli JSON (metin yoksa null) döner.
 */
function dfb_sanitize_search( $raw, $n ) {
	$out   = array();
	$chars = 0;
	$total = 0;
	for ( $i = 0; $i < $n; $i++ ) {
		$items = array();
		$len   = 0;
		foreach ( (array) ( $raw[ $i ] ?? array() ) as $it ) {
			if ( ! is_array( $it ) || ! isset( $it[0] ) || ! is_string( $it[0] ) ) {
				continue;
			}
			$t = wp_check_invalid_utf8( $it[0] );
			$t = preg_replace( '/[\x00-\x1F\x7F]+/u', ' ', $t );
			$t = mb_substr( (string) $t, 0, 500 );
			if ( '' === trim( $t ) || $len > 40000 ) {
				continue;
			}
			$num = function ( $v ) {
				return round( max( 0, min( 1, (float) $v ) ), 4 );
			};
			$items[] = array( $t, $num( $it[1] ?? 0 ), $num( $it[2] ?? 0 ), $num( $it[3] ?? 0 ), $num( $it[4] ?? 0 ), empty( $it[5] ) ? 0 : 1 );
			$len    += mb_strlen( $t );
		}
		$chars += $len;
		$out[]  = $items;
		$total += count( $items );
		if ( $total > 400000 ) {
			return null;
		}
	}
	if ( ! $chars ) {
		return null;
	}
	$json = wp_json_encode( $out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP );
	return ( $json && strlen( $json ) < 12 * 1024 * 1024 ) ? $json : null;
}

function dfb_standalone_index( $title, $noindex ) {
	$t = esc_html( $title );
	$r = $noindex ? "<meta name=\"robots\" content=\"noindex, nofollow\">\n" : '';
	return "<!DOCTYPE html>\n<html lang=\"tr\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n{$r}<title>{$t}</title>\n<link rel=\"stylesheet\" href=\"assets/player.css\">\n<style>html,body{margin:0;height:100%;background:#111}#flipbook{height:100%}</style>\n</head>\n<body>\n<div id=\"flipbook\"></div>\n<script src=\"assets/page-flip.js\"></script>\n<script src=\"assets/player.js\"></script>\n<script src=\"data.js\"></script>\n<script>FlipbookPlayer.mount(document.getElementById('flipbook'), window.FLIPBOOK_DATA, { hash: !window.FLIPBOOK_DATA.scorm });</script>\n</body>\n</html>\n";
}

/* ---------------- sil ---------------- */
function dfb_rest_delete( WP_REST_Request $r ) {
	$post = dfb_rest_book( $r );
	$dir  = dfb_book_dir_for( $post );
	if ( $dir && is_dir( $dir ) ) {
		dfb_rrmdir( $dir );
	}
	wp_delete_post( $post->ID, true );
	return array( 'deleted' => true );
}
