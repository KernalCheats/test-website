import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertProductSchema } from "@shared/schema";
import type { InsertProduct, Product } from "@shared/schema";
import Navigation from "@/components/navigation";
import Footer from "@/components/footer";
import AdminLogin from "@/components/admin-login";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

export default function AdminPanel() {
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoading: authLoading, refetch: refetchAuth } = useAdminAuth();

  const { data: products, isLoading } = useQuery<Product[]>({
    queryKey: ["/api/products"],
    enabled: isAuthenticated
  });

  const form = useForm<InsertProduct>({
    resolver: zodResolver(insertProductSchema),
    defaultValues: {
      name: "",
      description: "",
      price: "",
      period: "month",
      category: "",
      features: [] as string[],
      imageUrl: "",
      isPopular: "false",
      isNew: "false",
      isBestseller: "false",
      sellAuthProductId: "",
      sellAuthShopId: "174522" // Default to your shop ID
    }
  });

  const addProductMutation = useMutation({
    mutationFn: async (productData: InsertProduct) => {
      const response = await apiRequest('POST', '/api/admin/products', productData);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Product added successfully!"
      });
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      form.reset();
      setIsAddingProduct(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to add product. Please try again.",
        variant: "destructive"
      });
      console.error('Failed to add product:', error);
    }
  });

  const deleteProductMutation = useMutation({
    mutationFn: async (productId: string) => {
      const response = await apiRequest('DELETE', `/api/admin/products/${productId}`);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Product deleted successfully!"
      });
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to delete product. Please try again.",
        variant: "destructive"
      });
      console.error('Failed to delete product:', error);
    }
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/admin/logout');
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Logged out successfully!"
      });
      refetchAuth();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to logout. Please try again.",
        variant: "destructive"
      });
      console.error('Failed to logout:', error);
    }
  });

  const onSubmit = (data: InsertProduct) => {
    // Convert features string to array
    const featuresArray = Array.isArray(data.features) 
      ? data.features 
      : data.features.toString().split('\n').filter(f => f.trim());
    
    const productData = {
      ...data,
      features: featuresArray
    };
    addProductMutation.mutate(productData);
  };

  // Show loading screen while checking authentication
  if (authLoading) {
    return (
      <div className="min-h-screen bg-black text-white font-inter flex items-center justify-center">
        <div className="text-center">
          <i className="fas fa-spinner fa-spin text-4xl text-neon-purple mb-4"></i>
          <p className="text-gray-300">Loading admin panel...</p>
        </div>
      </div>
    );
  }

  // Show login form if not authenticated
  if (!isAuthenticated) {
    return <AdminLogin onSuccess={() => refetchAuth()} />;
  }

  return (
    <div className="min-h-screen bg-black text-white font-inter">
      <Navigation />
      <div className="pt-20 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h1 className="text-4xl md:text-5xl font-bold mb-6">
              <span className="text-gradient">Admin Panel</span>
            </h1>
            <p className="text-xl text-gray-300 mb-6">
              Manage products and SellAuth integration
            </p>
            <div className="flex justify-center">
              <Button
                onClick={() => logoutMutation.mutate()}
                disabled={logoutMutation.isPending}
                variant="outline"
                className="border-gray-600 text-white hover:bg-gray-700"
              >
                <i className="fas fa-sign-out-alt mr-2"></i>
                Logout
              </Button>
            </div>
          </div>

          {/* Add Product Button */}
          <div className="mb-8">
            <Button
              onClick={() => setIsAddingProduct(!isAddingProduct)}
              className="bg-neon-purple hover:bg-purple-600 text-white"
            >
              <i className="fas fa-plus mr-2"></i>
              {isAddingProduct ? "Cancel" : "Add New Product"}
            </Button>
          </div>

          {/* Add Product Form */}
          {isAddingProduct && (
            <div className="bg-medium-gray rounded-xl p-8 mb-8 border border-gray-700">
              <h2 className="text-2xl font-bold mb-6 text-neon-purple">Add New Product</h2>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Basic Info */}
                    <FormField
                      control={form.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Product Name</FormLabel>
                          <FormControl>
                            <Input {...field} className="bg-black border-gray-600 text-white" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="category"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Category</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="e.g., Apex Legends, Valorant" className="bg-black border-gray-600 text-white" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="price"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Base Price (USD)</FormLabel>
                          <FormControl>
                            <Input {...field} type="number" step="0.01" className="bg-black border-gray-600 text-white" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="period"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Base Period</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger className="bg-black border-gray-600 text-white">
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="day">Day</SelectItem>
                              <SelectItem value="week">Week</SelectItem>
                              <SelectItem value="month">Month</SelectItem>
                              <SelectItem value="year">Year</SelectItem>
                              <SelectItem value="lifetime">Lifetime</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* SellAuth Configuration */}
                    <FormField
                      control={form.control}
                      name="sellAuthProductId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>SellAuth Product ID</FormLabel>
                          <FormControl>
                            <Input {...field} value={field.value || ""} placeholder="e.g., 436109" className="bg-black border-gray-600 text-white" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="sellAuthShopId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>SellAuth Shop ID</FormLabel>
                          <FormControl>
                            <Input {...field} value={field.value || ""} className="bg-black border-gray-600 text-white" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="imageUrl"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Image URL (optional)</FormLabel>
                          <FormControl>
                            <Input {...field} value={field.value || ""} type="url" className="bg-black border-gray-600 text-white" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea {...field} className="bg-black border-gray-600 text-white min-h-[100px]" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="features"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Features (one per line)</FormLabel>
                        <FormControl>
                          <Textarea 
                            {...field} 
                            placeholder="ESP Wallhack&#10;Aimbot&#10;Triggerbot&#10;Radar Hack"
                            className="bg-black border-gray-600 text-white min-h-[120px]"
                            value={Array.isArray(field.value) ? field.value.join('\n') : field.value}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Product Badges */}
                  <div className="grid grid-cols-3 gap-6">
                    <FormField
                      control={form.control}
                      name="isPopular"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Popular Product</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger className="bg-black border-gray-600 text-white">
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="false">No</SelectItem>
                              <SelectItem value="true">Yes</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="isNew"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>New Product</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger className="bg-black border-gray-600 text-white">
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="false">No</SelectItem>
                              <SelectItem value="true">Yes</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="isBestseller"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Bestseller</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger className="bg-black border-gray-600 text-white">
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="false">No</SelectItem>
                              <SelectItem value="true">Yes</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="flex gap-4">
                    <Button
                      type="submit"
                      disabled={addProductMutation.isPending}
                      className="bg-neon-purple hover:bg-purple-600 text-white"
                    >
                      {addProductMutation.isPending ? (
                        <i className="fas fa-spinner fa-spin mr-2"></i>
                      ) : (
                        <i className="fas fa-plus mr-2"></i>
                      )}
                      Add Product
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsAddingProduct(false)}
                      className="border-gray-600 text-white hover:bg-gray-700"
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              </Form>
            </div>
          )}

          {/* Existing Products */}
          <div>
            <h2 className="text-2xl font-bold mb-6 text-neon-purple">Existing Products</h2>
            {isLoading ? (
              <div className="text-center py-8">
                <i className="fas fa-spinner fa-spin text-2xl text-neon-purple"></i>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {products?.map((product) => (
                  <div key={product.id} className="bg-medium-gray rounded-xl p-6 border border-gray-700">
                    <div className="flex justify-between items-start mb-4">
                      <h3 className="text-xl font-bold">{product.name}</h3>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => deleteProductMutation.mutate(product.id)}
                        disabled={deleteProductMutation.isPending}
                      >
                        <i className="fas fa-trash"></i>
                      </Button>
                    </div>
                    
                    <div className="space-y-2 text-sm">
                      <p><span className="text-gray-400">Price:</span> ${product.price}/{product.period}</p>
                      <p><span className="text-gray-400">Category:</span> {product.category}</p>
                      <p><span className="text-gray-400">SellAuth Product ID:</span> {product.sellAuthProductId || "Not set"}</p>
                      <p><span className="text-gray-400">Features:</span> {product.features.length} features</p>
                    </div>
                    
                    <div className="flex flex-wrap gap-2 mt-4">
                      {product.isPopular === "true" && (
                        <span className="px-2 py-1 bg-neon-purple text-white text-xs rounded-full">POPULAR</span>
                      )}
                      {product.isNew === "true" && (
                        <span className="px-2 py-1 bg-blue-500 text-white text-xs rounded-full">NEW</span>
                      )}
                      {product.isBestseller === "true" && (
                        <span className="px-2 py-1 bg-yellow-500 text-black text-xs rounded-full">BESTSELLER</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}