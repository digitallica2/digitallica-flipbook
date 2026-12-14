<?php
/**
 * Dosya saklama yardımcıları. Flipbook'lar wp-content/uploads/flipbooks/<slug>/ altında durur.
 *
 * Klasör yapısı:
 *   v<rev>/pages/001.webp, v<rev>/thumbs/001.jpg   yayındaki sayfa görüntüleri (v1.0 kayıtlarında kökte pages/, thumbs/)
 *   cover.jpg, data.js, index.html, assets/        yayındaki flipbook
 *   files/                                         linklerden indirilen dosyalar, video, ses, görseller
 *   source.pdf, project.json                       yayındaki kaynak PDF ve editör verisi
 *   draft/source.pdf                               taslaktaki yeni PDF sürümü (yayınlanınca source.pdf olur)
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function dfb_base_dir() {
	$u = wp_upload_dir( null, false );
	return trailingslashit( $u['basedir'] ) . 'flipbooks';
}

function dfb_base_url() {
	$u = wp_upload_dir( null, false );
	return trailingslashit( $u['baseurl'] ) . 'flipbooks';
}

function dfb_ensure_base_dir() {
	$dir = dfb_base_dir();
	if ( ! is_dir( $dir ) ) {
		wp_mkdir_p( $dir );
	}
	if ( ! file_exists( $dir . '/index.php' ) ) {
		@file_put_contents( $dir . '/index.php', "<?php\n// Silence is golden.\n" ); // phpcs:ignore
	}
	return $dir;
}

/** Kitap klasörüne Apache için erişim kuralları yazar (kaynak PDF, proje ve taslak dışarıya kapalı). */
function dfb_protect_book_dir( $dir ) {
	$rules = "# Digitallica Flipbook\n<FilesMatch \"^(source\\.pdf|project\\.json|.*\\.part|.*\\.off)$\">\n  <IfModule mod_authz_core.c>\n    Require all denied\n  </IfModule>\n  <IfModule !mod_authz_core.c>\n    Order allow,deny\n    Deny from all\n  </IfModule>\n</FilesMatch>\nOptions -Indexes\n";
	if ( ! file_exists( $dir . '/.htaccess' ) ) {
		@file_put_contents( $dir . '/.htaccess', $rules ); // phpcs:ignore
	}
	if ( is_dir( $dir . '/draft' ) && ! file_exists( $dir . '/draft/.htaccess' ) ) {
		@file_put_contents( $dir . '/draft/.htaccess', "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n" ); // phpcs:ignore
	}
}

/** Slug yalnızca a-z, 0-9 ve tire içerebilir. */
function dfb_clean_slug( $slug ) {
	$slug = sanitize_title( remove_accents( (string) $slug ) );
	$slug = preg_replace( '/[^a-z0-9-]+/', '', strtolower( $slug ) );
	$slug = trim( preg_replace( '/-+/', '-', $slug ), '-' );
	return substr( $slug, 0, 80 );
}

function dfb_book_dir( $slug ) {
	$slug = dfb_clean_slug( $slug );
	if ( '' === $slug ) {
		return false;
	}
	return dfb_base_dir() . '/' . $slug;
}

function dfb_book_files_url( $slug ) {
	return dfb_base_url() . '/' . dfb_clean_slug( $slug ) . '/';
}

function dfb_public_url( $slug ) {
	return home_url( '/' . DFB_PUBLIC_BASE . '/' . dfb_clean_slug( $slug ) . '/' );
}

function dfb_studio_url( $path = '' ) {
	return home_url( '/' . DFB_STUDIO_BASE . '/' . ltrim( $path, '/' ) );
}

/** Kullanılmayan bir slug üretir (kayıtlar ve klasörler arasında benzersiz). */
function dfb_unique_slug( $slug, $exclude_id = 0 ) {
	$base = dfb_clean_slug( $slug );
	if ( '' === $base ) {
		$base = 'flipbook';
	}
	$candidate = $base;
	$i         = 2;
	while ( dfb_slug_taken( $candidate, $exclude_id ) ) {
		$candidate = $base . '-' . $i;
		$i++;
	}
	return $candidate;
}

function dfb_slug_taken( $slug, $exclude_id = 0 ) {
	$q = get_posts(
		array(
			'post_type'      => DFB_CPT,
			'post_status'    => 'any',
			'meta_key'       => '_dfb_slug', // phpcs:ignore
			'meta_value'     => $slug, // phpcs:ignore
			'fields'         => 'ids',
			'posts_per_page' => 1,
			'post__not_in'   => $exclude_id ? array( $exclude_id ) : array(),
		)
	);
	if ( $q ) {
		return true;
	}
	return is_dir( dfb_base_dir() . '/' . $slug );
}

function dfb_get_book_by_slug( $slug ) {
	$q = get_posts(
		array(
			'post_type'      => DFB_CPT,
			'post_status'    => 'publish',
			'meta_key'       => '_dfb_slug', // phpcs:ignore
			'meta_value'     => dfb_clean_slug( $slug ), // phpcs:ignore
			'posts_per_page' => 1,
		)
	);
	return $q ? $q[0] : null;
}

/** Klasörü güvenli şekilde siler (yalnızca flipbooks klasörünün altındaysa). */
function dfb_rrmdir( $dir ) {
	$base = realpath( dfb_base_dir() );
	$real = realpath( $dir );
	if ( ! $base || ! $real || 0 !== strpos( $real, $base . DIRECTORY_SEPARATOR ) ) {
		return false;
	}
	$it = new RecursiveIteratorIterator(
		new RecursiveDirectoryIterator( $real, FilesystemIterator::SKIP_DOTS ),
		RecursiveIteratorIterator::CHILD_FIRST
	);
	foreach ( $it as $f ) {
		$f->isDir() && ! $f->isLink() ? rmdir( $f->getPathname() ) : unlink( $f->getPathname() );
	}
	return rmdir( $real );
}

function dfb_dir_size( $dir ) {
	$size = 0;
	if ( ! is_dir( $dir ) ) {
		return 0;
	}
	$it = new RecursiveIteratorIterator( new RecursiveDirectoryIterator( $dir, FilesystemIterator::SKIP_DOTS ) );
	foreach ( $it as $f ) {
		$size += $f->getSize();
	}
	return $size;
}

function dfb_is_active( $id ) {
	$v = get_post_meta( $id, '_dfb_active', true );
	return '' === $v || '1' === (string) $v;
}

/** Yayındaki data.js ve index.html dosyalarının adları (pasifken .off uzantılı tutulur). */
function dfb_published_name( $file, $active ) {
	return $active ? $file : $file . '.off';
}

/** Kitabın aktif/pasif durumuna göre yayındaki dosyaları açar ya da kapatır. */
function dfb_apply_active_files( $dir, $active ) {
	foreach ( array( 'data.js', 'index.html', 'search.js' ) as $f ) {
		$on  = $dir . '/' . $f;
		$off = $dir . '/' . $f . '.off';
		if ( $active && file_exists( $off ) ) {
			if ( file_exists( $on ) ) {
				@unlink( $on ); // phpcs:ignore
			}
			rename( $off, $on );
		} elseif ( ! $active && file_exists( $on ) ) {
			if ( file_exists( $off ) ) {
				@unlink( $off ); // phpcs:ignore
			}
			rename( $on, $off );
		}
	}
}

/** Yayındaki arama dizinini (search.js içeriği) dizi olarak okur. */
function dfb_read_search( $dir ) {
	foreach ( array( 'search.js', 'search.js.off' ) as $f ) {
		if ( file_exists( $dir . '/' . $f ) ) {
			$txt = file_get_contents( $dir . '/' . $f ); // phpcs:ignore
			$p   = strpos( $txt, '=' );
			if ( false === $p ) {
				return null;
			}
			$d = json_decode( preg_replace( '/;\s*$/', '', trim( substr( $txt, $p + 1 ) ) ), true );
			return is_array( $d ) ? $d : null;
		}
	}
	return null;
}

/** Yayındaki veriyi (data.js içeriği) dizi olarak okur. */
function dfb_read_published_data( $dir ) {
	foreach ( array( 'data.js', 'data.js.off' ) as $f ) {
		if ( file_exists( $dir . '/' . $f ) ) {
			$txt = file_get_contents( $dir . '/' . $f ); // phpcs:ignore
			$p   = strpos( $txt, '=' );
			if ( false === $p ) {
				return null;
			}
			$json = trim( substr( $txt, $p + 1 ) );
			$json = preg_replace( '/;\s*$/', '', $json );
			$d    = json_decode( $json, true );
			return is_array( $d ) ? $d : null;
		}
	}
	return null;
}

function dfb_views_last_days( $id, $days = 30 ) {
	$daily = json_decode( (string) get_post_meta( $id, '_dfb_views_daily', true ), true );
	if ( ! is_array( $daily ) ) {
		return 0;
	}
	$sum   = 0;
	$limit = gmdate( 'Y-m-d', time() - ( $days - 1 ) * DAY_IN_SECONDS );
	foreach ( $daily as $d => $c ) {
		if ( $d >= $limit ) {
			$sum += (int) $c;
		}
	}
	return $sum;
}

function dfb_count_view( $id ) {
	$total = (int) get_post_meta( $id, '_dfb_views', true );
	update_post_meta( $id, '_dfb_views', $total + 1 );
	$daily = json_decode( (string) get_post_meta( $id, '_dfb_views_daily', true ), true );
	if ( ! is_array( $daily ) ) {
		$daily = array();
	}
	$today           = gmdate( 'Y-m-d' );
	$daily[ $today ] = ( isset( $daily[ $today ] ) ? (int) $daily[ $today ] : 0 ) + 1;
	ksort( $daily );
	$daily = array_slice( $daily, -90, null, true );
	update_post_meta( $id, '_dfb_views_daily', wp_json_encode( $daily ) );
}

function dfb_ts( $mysql_gmt ) {
	return $mysql_gmt ? (int) strtotime( $mysql_gmt . ' UTC' ) : 0;
}

/** Bir kitabın bilgilerini dizi olarak döndürür. */
function dfb_book_info( $post ) {
	$post = get_post( $post );
	if ( ! $post || DFB_CPT !== $post->post_type ) {
		return null;
	}
	$id       = $post->ID;
	$slug     = get_post_meta( $id, '_dfb_slug', true );
	$dir      = dfb_book_dir( $slug );
	$settings = json_decode( (string) get_post_meta( $id, '_dfb_settings', true ), true );
	$prefix   = (string) get_post_meta( $id, '_dfb_prefix', true );
	$files    = dfb_book_files_url( $slug );
	$pub_at   = (int) get_post_meta( $id, '_dfb_published_at', true );
	if ( ! $pub_at && 'publish' === $post->post_status ) {
		$pub_at = dfb_ts( $post->post_modified_gmt );
	}
	$draft_at  = (int) get_post_meta( $id, '_dfb_draft_at', true );
	$scorm_at  = (int) get_post_meta( $id, '_dfb_scorm_at', true );
	$cover_ver = ( $dir && file_exists( $dir . '/cover.jpg' ) ) ? filemtime( $dir . '/cover.jpg' ) : 0;
	return array(
		'id'            => $id,
		'title'         => $post->post_title,
		'slug'          => $slug,
		'status'        => 'publish' === $post->post_status ? 'published' : 'incomplete',
		'active'        => dfb_is_active( $id ),
		'pages'         => (int) get_post_meta( $id, '_dfb_pages', true ),
		'size'          => (int) get_post_meta( $id, '_dfb_size', true ),
		'links'         => (int) get_post_meta( $id, '_dfb_links', true ),
		'items'         => (int) get_post_meta( $id, '_dfb_items', true ),
		'views'         => (int) get_post_meta( $id, '_dfb_views', true ),
		'views30'       => dfb_views_last_days( $id, 30 ),
		'url'           => dfb_public_url( $slug ),
		'files_url'     => $files,
		'prefix'        => $prefix,
		'cover'         => $cover_ver ? $files . 'cover.jpg?v=' . $cover_ver : $files . $prefix . 'thumbs/001.jpg',
		'settings'      => is_array( $settings ) ? $settings : array(),
		'author'        => get_the_author_meta( 'display_name', $post->post_author ),
		'author_id'     => (int) $post->post_author,
		'created'       => dfb_ts( $post->post_date_gmt ),
		'modified'      => max( $pub_at, $draft_at, dfb_ts( $post->post_modified_gmt ) ),
		'published_at'  => $pub_at,
		'draft_at'      => $draft_at,
		'draft_changes' => (int) get_post_meta( $id, '_dfb_draft_changes', true ),
		'scorm_count'   => (int) get_post_meta( $id, '_dfb_scorm_count', true ),
		'scorm_at'      => $scorm_at,
		'scorm_stale'   => $scorm_at && $pub_at && $scorm_at < $pub_at,
		'can_delete'    => current_user_can( 'delete_post', $id ),
		'folder'        => (string) get_post_meta( $id, '_dfb_folder', true ),
	);
}

/* ---------------- klasörler ---------------- */
/** Klasör listesi: [ { id, name } ] (tüm stüdyo kullanıcıları için ortak). */
function dfb_get_folders() {
	$f = get_option( 'dfb_folders', array() );
	return is_array( $f ) ? array_values( array_filter( $f, function ( $x ) {
		return is_array( $x ) && ! empty( $x['id'] ) && isset( $x['name'] );
	} ) ) : array();
}

function dfb_save_folders( $folders ) {
	update_option( 'dfb_folders', array_values( $folders ), false );
}

function dfb_folder_exists( $id ) {
	foreach ( dfb_get_folders() as $f ) {
		if ( $f['id'] === $id ) {
			return true;
		}
	}
	return false;
}

/** Klasörü ve içindeki tüm dosyaları kopyalar. */
function dfb_copy_dir( $src, $dst ) {
	if ( ! is_dir( $src ) ) {
		return false;
	}
	if ( ! wp_mkdir_p( $dst ) ) {
		return false;
	}
	$it = new RecursiveIteratorIterator( new RecursiveDirectoryIterator( $src, FilesystemIterator::SKIP_DOTS ), RecursiveIteratorIterator::SELF_FIRST );
	foreach ( $it as $item ) {
		$rel    = substr( $item->getPathname(), strlen( $src ) + 1 );
		$target = $dst . '/' . $rel;
		if ( $item->isLink() ) {
			continue;
		}
		if ( $item->isDir() ) {
			wp_mkdir_p( $target );
		} elseif ( ! preg_match( '/\.part$/', $rel ) ) {
			if ( ! copy( $item->getPathname(), $target ) ) {
				return false;
			}
		}
	}
	return true;
}
