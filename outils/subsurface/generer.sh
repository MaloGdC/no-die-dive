#!/usr/bin/env bash
# Compile Subsurface à une version fixe et régénère tests/references/subsurface.json.
#
# Usage : outils/subsurface/generer.sh <dossier de travail>
# Prévu pour Ubuntu 24.04. Paquets nécessaires :
#   cmake ninja-build autoconf automake libtool pkg-config qtbase5-dev qttools5-dev
#   qttools5-dev-tools libqt5svg5-dev qtdeclarative5-dev qtconnectivity5-dev qtlocation5-dev
#   qtpositioning5-dev libgit2-dev libxml2-dev libxslt1-dev libzip-dev libsqlite3-dev libssl-dev
#   libcurl4-openssl-dev libusb-1.0-0-dev libbluetooth-dev
set -euo pipefail

COMMIT=e6ebf3c5e88ba4d0f94344528b6d00b360763e99
ici=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$1"
travail=$(cd "$1" && pwd)
source=$travail/subsurface
export PKG_CONFIG_PATH=$travail/install-root/lib/pkgconfig

if [ ! -d "$source" ]; then
	git init -q "$source"
	git -C "$source" fetch -q --depth 1 https://github.com/subsurface/subsurface "$COMMIT"
	git -C "$source" checkout -q FETCH_HEAD
	git -C "$source" submodule update --init --depth 1

	# Seule modification du code de Subsurface : la règle de vitesse de remontée devient
	# remplaçable, pour appliquer celle du cahier des charges. Le calcul de déco est intact.
	sed -i 's/^int ascent_velocity(/__attribute__((weak)) int ascent_velocity(/' "$source/core/planner.cpp"
	cat >> "$source/tests/CMakeLists.txt" <<-'FIN'

	add_executable(ReferencePlans ${REFERENCE_CPP})
	target_link_libraries(ReferencePlans subsurface_backend_shared ${TEST_SPECIFIC_LIBRARIES}
		subsurface_corelib RESOURCE_LIBRARY ${QT_TEST_LIBRARIES} ${SUBSURFACE_LINK_LIBRARIES})
	FIN
fi

if [ ! -d "$travail/install-root" ]; then
	cd "$source/libdivecomputer"
	autoreconf -i
	mkdir -p build && cd build
	../configure --prefix="$travail/install-root" --disable-examples --disable-doc --disable-shared
	make -j"$(nproc)"
	make install
fi

cmake -S "$source" -B "$travail/build" -G Ninja -DCMAKE_BUILD_TYPE=Release -DBUILD_TESTS=ON \
	-DNO_PRINTING=ON -DNO_USERMANUAL=ON -DBTSUPPORT=OFF -DLIBRAW_SUPPORT=OFF -DFORCE_LIBSSH=OFF \
	-DLIBGIT2_DYNAMIC=ON -DLIBGIT2_FROM_PKGCONFIG=ON -DLIBDC_FROM_PKGCONFIG=ON \
	-DREFERENCE_CPP="$ici/reference.cpp"
ninja -C "$travail/build" ReferencePlans TestPlan

export QT_QPA_PLATFORM=offscreen
"$travail/build/tests/TestPlan" # les propres tests du planificateur de Subsurface
python3 "$ici/profils.py" "$travail/build/tests/ReferencePlans" "$COMMIT"
