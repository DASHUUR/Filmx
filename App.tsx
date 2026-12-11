import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  SafeAreaView,
  View,
  Text,
  TextInput,
  ScrollView,
  Image,
  Pressable,
  StatusBar,
  StyleSheet,
  FlatList,
} from "react-native";

type Movie = {
  id: string;
  title: string;
  year: string;
  genre: string;
  rating: string;
  poster: string;
  backdrop: string;
  description: string;
};

const movies: Movie[] = [
  {
    id: "1",
    title: "Interstellar",
    year: "2014",
    genre: "Sci-Fi",
    rating: "8.7",
    poster: "https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/xJHokMbljvjADYdit5fK5VNsL1.jpg",
    description:
      "A team of explorers travels beyond this galaxy to discover whether mankind has a future among the stars.",
  },
  {
    id: "2",
    title: "Dune: Part Two",
    year: "2024",
    genre: "Adventure",
    rating: "8.5",
    poster: "https://image.tmdb.org/t/p/w500/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg",
    description:
      "Paul Atreides unites with Chani and the Fremen while seeking revenge against those who destroyed his family.",
  },
  {
    id: "3",
    title: "The Batman",
    year: "2022",
    genre: "Action",
    rating: "7.8",
    poster: "https://image.tmdb.org/t/p/w500/74xTEgt7R36Fpooo50r9T25onhq.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/b0PlSFdDwbyK0cf5RxwDpaOJQvQ.jpg",
    description:
      "Batman investigates corruption in Gotham City and follows a trail left by a mysterious criminal.",
  },
  {
    id: "4",
    title: "Spider-Man: Across the Spider-Verse",
    year: "2023",
    genre: "Animation",
    rating: "8.6",
    poster: "https://image.tmdb.org/t/p/w500/8Vt6mWEReuy4Of61Lnj5Xj704m8.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/8Vt6mWEReuy4Of61Lnj5Xj704m8.jpg",
    description:
      "Miles Morales journeys across the multiverse and meets a team of Spider-People protecting its existence.",
  },
  {
    id: "5",
    title: "Top Gun: Maverick",
    year: "2022",
    genre: "Action",
    rating: "8.2",
    poster: "https://image.tmdb.org/t/p/w500/62HCnUTziyWcpDaBO2i1DX17ljH.jpg",
    backdrop: "https://image.tmdb.org/t/p/w1280/62HCnUTziyWcpDaBO2i1DX17ljH.jpg",
    description:
      "After more than thirty years, Maverick returns to train a new generation of pilots for a dangerous mission.",
  },
];

const categories = ["All", "Action", "Sci-Fi", "Adventure", "Animation"];
const SAVED_MOVIES_KEY = "@filmx/saved-movies";

export default function App() {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [hasLoadedSavedMovies, setHasLoadedSavedMovies] = useState(false);

  useEffect(() => {
    const loadSavedMovies = async () => {
      try {
        const storedIds = await AsyncStorage.getItem(SAVED_MOVIES_KEY);
        if (storedIds) {
          const parsedIds: unknown = JSON.parse(storedIds);
          if (
            Array.isArray(parsedIds) &&
            parsedIds.every((id) => typeof id === "string")
          ) {
            setSavedIds(parsedIds);
          }
        }
      } catch (error) {
        console.warn("Could not load saved movies", error);
        Alert.alert("My List", "Saved movies could not be loaded.");
      } finally {
        setHasLoadedSavedMovies(true);
      }
    };

    loadSavedMovies();
  }, []);

  useEffect(() => {
    if (!hasLoadedSavedMovies) {
      return;
    }

    const saveMovies = async () => {
      try {
        await AsyncStorage.setItem(SAVED_MOVIES_KEY, JSON.stringify(savedIds));
      } catch (error) {
        console.warn("Could not save movies", error);
        Alert.alert("My List", "Your changes could not be saved.");
      }
    };

    saveMovies();
  }, [hasLoadedSavedMovies, savedIds]);

  const filteredMovies = useMemo(() => {
    return movies.filter((movie) => {
      const matchesSearch = movie.title
        .toLowerCase()
        .includes(search.trim().toLowerCase());
      const matchesCategory =
        activeCategory === "All" || movie.genre === activeCategory;
      return matchesSearch && matchesCategory;
    });
  }, [search, activeCategory]);

  const toggleSaved = (id: string) => {
    setSavedIds((current) =>
      current.includes(id)
        ? current.filter((savedId) => savedId !== id)
        : [...current, id]
    );
  };

  const featured = movies[0];

  if (selectedMovie) {
    const isSaved = savedIds.includes(selectedMovie.id);
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="light-content" />
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={styles.detailHero}>
            <Image
              source={{ uri: selectedMovie.backdrop }}
              style={styles.detailImage}
              resizeMode="cover"
            />
            <View style={styles.detailShade} />
            <Pressable style={styles.backButton} onPress={() => setSelectedMovie(null)}>
              <Text style={styles.backText}>‹  Back</Text>
            </Pressable>
          </View>
          <View style={styles.detailContent}>
            <Text style={styles.detailTitle}>{selectedMovie.title}</Text>
            <Text style={styles.meta}>
              {selectedMovie.year}  ·  {selectedMovie.genre}  ·  ★ {selectedMovie.rating}
            </Text>
            <Text style={styles.sectionTitle}>Synopsis</Text>
            <Text style={styles.description}>{selectedMovie.description}</Text>
            <Pressable
              style={[styles.primaryButton, isSaved && styles.savedButton]}
              onPress={() => toggleSaved(selectedMovie.id)}
            >
              <Text style={styles.primaryButtonText}>
                {isSaved ? "✓  Saved to My List" : "+  Add to My List"}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={styles.logo}>FILM<Text style={styles.logoAccent}>X</Text></Text>
            <Text style={styles.tagline}>MOVIES FOR YOUR MOOD</Text>
          </View>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>U</Text>
          </View>
        </View>

        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>⌕</Text>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search movies..."
            placeholderTextColor="#777987"
            style={styles.searchInput}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch("")}>
              <Text style={styles.clearText}>×</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Featured</Text>
          <Text style={styles.smallLabel}>EDITOR'S PICK</Text>
        </View>

        <Pressable style={styles.featuredCard} onPress={() => setSelectedMovie(featured)}>
          <Image source={{ uri: featured.backdrop }} style={styles.featuredImage} />
          <View style={styles.featuredOverlay} />
          <View style={styles.featuredInfo}>
            <View style={styles.featuredBadge}>
              <Text style={styles.featuredBadgeText}>FEATURED MOVIE</Text>
            </View>
            <Text style={styles.featuredTitle}>{featured.title}</Text>
            <Text style={styles.featuredMeta}>{featured.year}  ·  {featured.genre}  ·  ★ {featured.rating}</Text>
            <View style={styles.watchButton}>
              <Text style={styles.watchButtonText}>View details  ›</Text>
            </View>
          </View>
        </Pressable>

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Explore movies</Text>
          <Text style={styles.countLabel}>{filteredMovies.length} titles</Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryList}
        >
          {categories.map((category) => {
            const active = activeCategory === category;
            return (
              <Pressable
                key={category}
                onPress={() => setActiveCategory(category)}
                style={[styles.categoryChip, active && styles.activeChip]}
              >
                <Text style={[styles.categoryText, active && styles.activeCategoryText]}>
                  {category}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {filteredMovies.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No movies found</Text>
            <Text style={styles.emptyText}>Try another title or category.</Text>
          </View>
        ) : (
          <FlatList
            data={filteredMovies}
            keyExtractor={(item) => item.id}
            numColumns={2}
            scrollEnabled={false}
            columnWrapperStyle={styles.movieRow}
            contentContainerStyle={styles.movieGrid}
            renderItem={({ item }) => {
              const saved = savedIds.includes(item.id);
              return (
                <Pressable style={styles.movieCard} onPress={() => setSelectedMovie(item)}>
                  <View style={styles.posterWrap}>
                    <Image source={{ uri: item.poster }} style={styles.poster} resizeMode="cover" />
                    <View style={styles.ratingPill}>
                      <Text style={styles.ratingText}>★ {item.rating}</Text>
                    </View>
                    <Pressable
                      style={styles.saveButton}
                      onPress={(event) => {
                        event.stopPropagation();
                        toggleSaved(item.id);
                      }}
                    >
                      <Text style={styles.saveButtonText}>{saved ? "♥" : "＋"}</Text>
                    </Pressable>
                  </View>
                  <Text style={styles.movieTitle} numberOfLines={1}>{item.title}</Text>
                  <Text style={styles.movieMeta}>{item.year}  ·  {item.genre}</Text>
                </Pressable>
              );
            }}
          />
        )}

        <View style={styles.footer}>
          <Text style={styles.footerLogo}>FILMX</Text>
          <Text style={styles.footerText}>Discover your next favorite movie.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#0B0D14" },
  header: {
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  logo: { color: "#FFFFFF", fontSize: 28, fontWeight: "900", letterSpacing: 1.5 },
  logoAccent: { color: "#F5B942" },
  tagline: { color: "#777987", fontSize: 9, letterSpacing: 2.1, marginTop: 2 },
  avatar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: "#202432",
    alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#34394A",
  },
  avatarText: { color: "#F5B942", fontSize: 16, fontWeight: "800" },
  searchBox: {
    marginHorizontal: 22, marginBottom: 27, height: 48, borderRadius: 13,
    backgroundColor: "#171A25", borderWidth: 1, borderColor: "#272B39",
    flexDirection: "row", alignItems: "center", paddingHorizontal: 14,
  },
  searchIcon: { color: "#A5A8B5", fontSize: 25, marginRight: 9, transform: [{ rotate: "-20deg" }] },
  searchInput: { flex: 1, color: "#FFFFFF", fontSize: 14, paddingVertical: 0 },
  clearText: { color: "#A5A8B5", fontSize: 24, paddingLeft: 8 },
  sectionHeading: {
    paddingHorizontal: 22, marginBottom: 13, flexDirection: "row",
    justifyContent: "space-between", alignItems: "center",
  },
  sectionTitle: { color: "#FFFFFF", fontSize: 19, fontWeight: "800" },
  smallLabel: { color: "#F5B942", fontSize: 9, fontWeight: "800", letterSpacing: 1.5 },
  featuredCard: {
    marginHorizontal: 22, height: 205, borderRadius: 18, overflow: "hidden",
    backgroundColor: "#202432", marginBottom: 29,
  },
  featuredImage: { width: "100%", height: "100%", position: "absolute" },
  featuredOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(5,7,13,0.48)" },
  featuredInfo: { flex: 1, justifyContent: "flex-end", padding: 17 },
  featuredBadge: {
    alignSelf: "flex-start", backgroundColor: "#F5B942", paddingHorizontal: 9,
    paddingVertical: 5, borderRadius: 5, marginBottom: 9,
  },
  featuredBadgeText: { color: "#11131A", fontSize: 8, fontWeight: "900", letterSpacing: 1 },
  featuredTitle: { color: "#FFFFFF", fontSize: 25, fontWeight: "900" },
  featuredMeta: { color: "#D0D2DA", fontSize: 11, marginTop: 5 },
  watchButton: {
    alignSelf: "flex-start", marginTop: 12, backgroundColor: "#FFFFFF",
    borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8,
  },
  watchButtonText: { color: "#10131B", fontSize: 11, fontWeight: "800" },
  countLabel: { color: "#777987", fontSize: 11 },
  categoryList: { paddingHorizontal: 22, paddingBottom: 17, gap: 8 },
  categoryChip: {
    borderRadius: 20, borderWidth: 1, borderColor: "#303443",
    paddingHorizontal: 15, paddingVertical: 8, backgroundColor: "#141722",
  },
  activeChip: { backgroundColor: "#F5B942", borderColor: "#F5B942" },
  categoryText: { color: "#A5A8B5", fontSize: 11, fontWeight: "700" },
  activeCategoryText: { color: "#11131A" },
  movieGrid: { paddingHorizontal: 22, paddingBottom: 8 },
  movieRow: { justifyContent: "space-between", marginBottom: 19 },
  movieCard: { width: "48%" },
  posterWrap: {
    width: "100%", height: 218, borderRadius: 13, overflow: "hidden",
    backgroundColor: "#202432", position: "relative",
  },
  poster: { width: "100%", height: "100%" },
  ratingPill: {
    position: "absolute", left: 9, top: 9, backgroundColor: "rgba(10,12,18,0.85)",
    borderRadius: 6, paddingHorizontal: 7, paddingVertical: 5,
  },
  ratingText: { color: "#F5B942", fontSize: 10, fontWeight: "800" },
  saveButton: {
    position: "absolute", right: 9, top: 9, width: 29, height: 29, borderRadius: 15,
    backgroundColor: "rgba(10,12,18,0.85)", alignItems: "center", justifyContent: "center",
  },
  saveButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  movieTitle: { color: "#FFFFFF", fontSize: 13, fontWeight: "800", marginTop: 9 },
  movieMeta: { color: "#858997", fontSize: 10, marginTop: 4 },
  emptyState: { alignItems: "center", paddingVertical: 38 },
  emptyTitle: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  emptyText: { color: "#858997", fontSize: 12, marginTop: 6 },
  footer: { alignItems: "center", paddingVertical: 27, borderTopWidth: 1, borderTopColor: "#202432", marginTop: 12 },
  footerLogo: { color: "#F5B942", fontSize: 13, fontWeight: "900", letterSpacing: 3 },
  footerText: { color: "#777987", fontSize: 10, marginTop: 6 },
  detailHero: { height: 280, backgroundColor: "#202432" },
  detailImage: { width: "100%", height: "100%" },
  detailShade: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(5,7,13,0.35)" },
  backButton: {
    position: "absolute", top: 15, left: 18, backgroundColor: "rgba(10,12,18,0.8)",
    borderRadius: 9, paddingHorizontal: 13, paddingVertical: 9,
  },
  backText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  detailContent: { padding: 22 },
  detailTitle: { color: "#FFFFFF", fontSize: 27, fontWeight: "900" },
  meta: { color: "#F5B942", fontSize: 12, marginTop: 9 },
  description: { color: "#B7BAC5", fontSize: 14, lineHeight: 22, marginTop: 9 },
  primaryButton: {
    backgroundColor: "#F5B942", borderRadius: 11, paddingVertical: 14,
    alignItems: "center", marginTop: 25,
  },
  savedButton: { backgroundColor: "#303747" },
  primaryButtonText: { color: "#11131A", fontSize: 13, fontWeight: "900" },
});
